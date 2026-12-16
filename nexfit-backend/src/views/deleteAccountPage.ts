export const DELETE_ACCOUNT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NexFit — Account &amp; Data Deletion Request</title>
  <style>
    :root {
      --bg: #10191D;
      --surface: #172227;
      --surface-elevated: #1F2D34;
      --border: #2A3A42;
      --primary: #B7F51A;
      --secondary: #E9EEF0;
      --muted: #9BA7AD;
      --danger: #FF5B5B;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: var(--bg);
      color: var(--secondary);
      line-height: 1.6;
      padding: 32px 16px;
    }
    main {
      max-width: 760px;
      margin: 0 auto;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 16px;
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: #1E2E18;
      border: 1px solid #3A571F;
      color: var(--primary);
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 1.4px;
      text-transform: uppercase;
    }
    h1 {
      margin: 8px 0 8px;
      font-size: 30px;
      color: #F4F7F8;
      letter-spacing: -0.5px;
    }
    .subtitle {
      margin: 0 0 24px;
      color: var(--muted);
      font-size: 15px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 22px;
      margin-bottom: 16px;
    }
    h2 {
      margin: 0 0 10px;
      font-size: 18px;
      color: #F4F7F8;
    }
    p, li {
      color: var(--secondary);
      font-size: 14px;
    }
    ol, ul {
      padding-left: 20px;
      margin: 8px 0 0;
    }
    li { margin-bottom: 6px; }
    .highlight {
      color: var(--primary);
      font-weight: 700;
    }
    .warning {
      background: #2B1A1D;
      border: 1px solid #6E2B31;
      border-radius: 12px;
      padding: 14px 16px;
      color: #FFD5D5;
      font-size: 13px;
      margin-top: 12px;
    }
    .contact-box {
      background: var(--surface-elevated);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      margin-top: 10px;
    }
    a {
      color: var(--primary);
      font-weight: 700;
      text-decoration: none;
    }
    a:hover { text-decoration: underline; }
    footer {
      text-align: center;
      color: var(--muted);
      font-size: 12px;
      margin-top: 28px;
    }
  </style>
</head>
<body>
  <main>
    <div class="brand">
      <span class="badge">NexFit &bull; Fitness Tracker</span>
    </div>
    <h1>Account &amp; Data Deletion Request</h1>
    <p class="subtitle">
      Official deletion instructions for <strong>NexFit</strong> (Android package:
      <code>com.shivaytechinnovation.NexFit</code>), developed by <strong>ShivayTech Innovation</strong>.
    </p>

    <section class="card">
      <h2>Option 1: Delete Directly Inside the NexFit App (Immediate)</h2>
      <ol>
        <li>Open the <strong>NexFit</strong> app and sign in to your account.</li>
        <li>Go to the <strong>Profile</strong> tab.</li>
        <li>Scroll to <strong>Account &amp; Privacy</strong> and tap <strong>Delete account</strong>.</li>
        <li>Review the permanent deletion notice, enter your current account password, and tap <strong>Permanently Delete Account</strong>.</li>
      </ol>
      <div class="warning">
        <strong>Permanent action:</strong> In-app account deletion executes immediately and cannot be undone.
      </div>
    </section>

    <section class="card">
      <h2>Option 2: Request Deletion via Email (If You Uninstalled the App)</h2>
      <p>
        If you no longer have access to the NexFit app, send an account deletion request from your registered email address:
      </p>
      <div class="contact-box">
        <div><strong>Contact Email:</strong> <a href="mailto:support@shivaytechinnovation.com?subject=NexFit%20Account%20Deletion%20Request">support@shivaytechinnovation.com</a></div>
        <div><strong>Subject Line:</strong> <code>NexFit Account Deletion Request</code></div>
      </div>
      <p style="margin-top: 12px;"><strong>Required Account Identification:</strong></p>
      <ul>
        <li>Your registered <strong>email address</strong> (send the request from this email address when possible).</li>
        <li>Your <strong>full name</strong> registered on your NexFit profile.</li>
        <li>Explicit confirmation that you want your NexFit account and all associated fitness data permanently deleted.</li>
      </ul>
    </section>

    <section class="card">
      <h2>What Data Is Permanently Deleted</h2>
      <p>Upon verification, NexFit permanently deletes all records tied to your account:</p>
      <ul>
        <li>Account profile (name, email address, hashed password, fitness preferences, and user ID).</li>
        <li>Workout plans and completed exercise progress.</li>
        <li>Logged workout sessions, exercises, sets, reps, duration, and burned calories.</li>
        <li>Nutrition logs, meals, food entries, calorie and macro targets.</li>
        <li>Hydration / water intake logs and daily targets.</li>
        <li>Body weight entries and body measurements.</li>
        <li>Streaks and unlocked achievements.</li>
      </ul>
    </section>

    <section class="card">
      <h2>Expected Deletion Timeline &amp; Retention Exceptions</h2>
      <ul>
        <li><strong>In-app deletion:</strong> Processed <span class="highlight">immediately</span> upon password verification; active sessions are cleared and you can no longer sign in.</li>
        <li><strong>Email deletion requests:</strong> Verified and completed within <span class="highlight">7 business days</span>, with email confirmation once finished.</li>
        <li><strong>Legally required retention exceptions:</strong> NexFit does not collect payment card or financial billing records. Limited non-profile technical records (such as transient server/security access logs or encrypted database disaster-recovery snapshots, where applicable by infrastructure) may remain temporarily until automatic rotation or as required to comply with applicable law, fraud prevention, or security obligations, and are not used for any active application purpose.</li>
      </ul>
    </section>

    <footer>
      NexFit &bull; ShivayTech Innovation &bull; Privacy &amp; Account Deletion
    </footer>
  </main>
</body>
</html>
`;
