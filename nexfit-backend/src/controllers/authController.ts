
import type { Request, Response } from 'express';
import mongoose, { type ClientSession } from 'mongoose';

import BodyMeasurement from '../models/BodyMeasurement';
import CustomExercise from '../models/CustomExercise';
import CustomFood from '../models/CustomFood';
import NutritionLog from '../models/NutritionLog';
import User from '../models/User';
import UserAchievement from '../models/UserAchievement';
import WaterLog from '../models/WaterLog';
import WorkoutPlan from '../models/WorkoutPlan';
import WorkoutSession from '../models/WorkoutSession';
import type { AuthenticatedRequest } from '../routes/authRoutes';
import {
  validateLoginInput,
  validateRegisterInput,
} from '../utils/validation';
import {
  createAccessToken,
  hashPassword,
  verifyPassword,
} from '../services/authService';

export async function register(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const validation = validateRegisterInput(req.body);

    if (!validation.valid) {
      res.status(400).json({
        success: false,
        message: validation.message,
      });
      return;
    }

    const { name, email, password, phoneNumber } = validation.data;

    const existingUser = await User.findOne({ email }).lean();

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
      return;
    }

    if (phoneNumber) {
      const existingPhone = await User.findOne({ phoneNumber }).lean();
      if (existingPhone) {
        res.status(409).json({
          success: false,
          message: 'An account with this phone number already exists.',
        });
        return;
      }
    }

    const passwordHash = await hashPassword(password);

    const user = await User.create({
      name,
      email,
      ...(phoneNumber !== undefined ? { phoneNumber } : {}),
      passwordHash,
    });

    const accessToken = createAccessToken(user.id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: {
        accessToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          fitnessGoal: user.fitnessGoal,
          experienceLevel: user.experienceLevel,
          workoutDaysPerWeek: user.workoutDaysPerWeek,
          dietPreference: user.dietPreference,
        },
      },
    });
  } catch (error) {
    if (
      error instanceof mongoose.Error &&
      error.name === 'ValidationError'
    ) {
      res.status(400).json({
        success: false,
        message: 'Please check your account details.',
      });
      return;
    }

    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 11000
    ) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
      return;
    }

    console.error('Registration error:', error);

    res.status(500).json({
      success: false,
      message: 'Unable to create your account right now.',
    });
  }
}

export async function login(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const validation = validateLoginInput(req.body);

    if (!validation.valid) {
      res.status(400).json({
        success: false,
        message: validation.message,
      });
      return;
    }

    const { email, password } = validation.data;

    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
      return;
    }

    const passwordMatches = await verifyPassword(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
      return;
    }

    const accessToken = createAccessToken(user.id);

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        accessToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          gender: user.gender,
          fitnessGoal: user.fitnessGoal,
          experienceLevel: user.experienceLevel,
          workoutDaysPerWeek: user.workoutDaysPerWeek,
          dietPreference: user.dietPreference,
          heightCm: user.heightCm,
          currentWeightKg: user.currentWeightKg,
          targetWeightKg: user.targetWeightKg,
        },
      },
    });
  
  } catch (error) {
    console.error('Login error:', error);

    res.status(500).json({
      success: false,
      message: 'Unable to log in right now.',
    });
  }

}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const code = 'code' in error ? (error as { code?: unknown }).code : undefined;
  const message =
    'message' in error && typeof (error as { message?: unknown }).message === 'string'
      ? (error as { message: string }).message
      : '';

  return (
    code === 20 ||
    /Transaction numbers are only allowed on a replica set member or mongos|Sessions are not supported/i.test(
      message
    )
  );
}

async function deleteOwnedDocuments(
  model: unknown,
  userObjectId: mongoose.Types.ObjectId,
  session?: ClientSession
): Promise<void> {
  const typedModel = model as mongoose.Model<Record<string, unknown>>;
  if (session) {
    await typedModel.deleteMany({ userId: userObjectId }, { session });
  } else {
    await typedModel.deleteMany({ userId: userObjectId });
  }
}

async function cascadeDeleteUserRecords(
  userObjectId: mongoose.Types.ObjectId,
  session?: ClientSession
): Promise<number> {
  await Promise.all([
    deleteOwnedDocuments(WorkoutPlan, userObjectId, session),
    deleteOwnedDocuments(WorkoutSession, userObjectId, session),
    deleteOwnedDocuments(NutritionLog, userObjectId, session),
    deleteOwnedDocuments(WaterLog, userObjectId, session),
    deleteOwnedDocuments(BodyMeasurement, userObjectId, session),
    deleteOwnedDocuments(UserAchievement, userObjectId, session),
    deleteOwnedDocuments(CustomExercise, userObjectId, session),
    deleteOwnedDocuments(CustomFood, userObjectId, session),
  ]);

  const userResult = session
    ? await User.deleteOne({ _id: userObjectId }, { session })
    : await User.deleteOne({ _id: userObjectId });
  return userResult.deletedCount ?? 0;
}

export async function deleteAccount(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const authenticatedUserId = req.userId;

  if (!authenticatedUserId || !mongoose.isValidObjectId(authenticatedUserId)) {
    res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
    return;
  }

  const password =
    req.body && typeof req.body === 'object' && 'password' in req.body
      ? (req.body as { password?: unknown }).password
      : undefined;

  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    res.status(400).json({
      success: false,
      message: 'Please enter your current password to confirm account deletion.',
    });
    return;
  }

  const userObjectId = new mongoose.Types.ObjectId(authenticatedUserId);

  try {
    const user = await User.findById(userObjectId).select('+passwordHash');

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
      return;
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);

    if (!passwordMatches) {
      res.status(403).json({
        success: false,
        message: 'Incorrect password. Account deletion cancelled.',
      });
      return;
    }

    let deletedUserCount = 0;
    const session = await mongoose.startSession();

    try {
      try {
        await session.withTransaction(async () => {
          deletedUserCount = await cascadeDeleteUserRecords(
            userObjectId,
            session
          );
        });
      } catch (txError) {
        if (!isTransactionUnsupportedError(txError)) {
          throw txError;
        }

        // Standalone MongoDB instances do not support multi-document transactions.
        deletedUserCount = await cascadeDeleteUserRecords(userObjectId);
      }
    } finally {
      await session.endSession();
    }

    if (deletedUserCount === 0) {
      res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message:
        'Your NexFit account and all associated data have been permanently deleted.',
    });
  } catch (error) {
    console.error('Delete account error:', error);

    res.status(500).json({
      success: false,
      message: 'Unable to delete your account right now. Please try again.',
    });
  }
}
