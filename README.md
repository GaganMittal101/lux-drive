# Lux Drive

Lux Drive connects travellers with rental options across Rajasthan. The website uses HTML, CSS and vanilla JavaScript, with an Express API and MySQL 8.4. Rental quotes, contact messages, accounts and bookings go to MySQL. A booking is confirmed after an administrator verifies the rental window and approves the quote.

## Run on Windows 11 in VS Code

1. Install Node.js 22 LTS or later. Open a new VS Code terminal after installing it. Run `node --version` and `npm.cmd --version`. [Download Node.js](https://nodejs.org/en/download)
2. Install MySQL Server 8.4 LTS and MySQL Workbench. During installation, configure MySQL Server to run as a Windows service on port 3306. Keep the password you choose for MySQL administration. [Download MySQL](https://dev.mysql.com/downloads/mysql/)
3. Extract the complete project and open the folder containing `package.json` in VS Code. Connect to MySQL through Workbench. Open `database/schema.sql` and run the whole script. Open and run `database/sample-data.sql` next. The second script adds the 45-city directory, guide catalogue and public content.
4. Create a separate MySQL account for the app. In Workbench use **Administration → Users and Privileges**. Under **Schema Privileges**, grant your local app account **SELECT**, **INSERT**, **UPDATE**, and **DELETE** on `lux_drive_db`. Use that account in `.env`. Use the administration account to import SQL files.
5. In the VS Code PowerShell terminal, copy the example configuration and generate a random session value.

   ```powershell
   Copy-Item .env.example .env
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Open `.env`. Enter `DB_USER` and `DB_PASSWORD` for the app account, and paste the generated value after `SESSION_SECRET=`. Keep port 3000 and database name `lux_drive_db` unless you selected different settings.
6. Install the dependencies and start development mode.

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

7. Open [Lux Drive locally](http://localhost:3000). [Database health check](http://localhost:3000/api/health) should return `{"status":"ready","database":"MySQL"}`. Keep the terminal open. Press **Ctrl+C** to stop the server.

Run `npm.cmd start` on later visits, or double-click **Start-Lux-Drive.cmd**. In Command Prompt, the equivalent commands are `npm install`, `npm run dev` and `npm start`. Press **Ctrl+C** in any older Lux Drive server terminal before using the same port.

## Accounts and admin access

Customers can create an account through **Sign In → Create an Account**. After registration, they sign in with their email and password to view enquiries and bookings in **Your profile**. For a fresh database, create the administrator from a trusted terminal in the project folder.

```powershell
npm.cmd run admin
```

Enter your own email and choose a password at the hidden prompt. Go directly to [Admin Sign in](http://localhost:3000/admin/login). The dashboard opens after your email and password are verified unless you opt in to an authenticator. The site stores salted password hashes and has separate administrator authorization. In **Customers**, administrators can send a reset link to a customer’s registered email.

If the dashboard opens **Account Security**, set up two-step verification:

1. Select **Set Up Authenticator**. In Google Authenticator or Microsoft Authenticator, add an account and scan the QR code.
2. On the same phone, select **Enter a setup key instead**. Add the key to the authenticator with the name **Lux Drive** and choose **Time-based**.
3. Type the current six-digit code from the app and select **Verify Access**. If the code has just expired, wait for the next one.

Use **Generate a New Setup Key** if you exposed or copied the previous key somewhere public. Replace the corresponding entry in your authenticator and keep the new key private.

The administrator can upload an image or use a project asset, create a fleet listing, assign a pickup city under **Vehicle locations**, add rates, and verify a time window under **Availability**. Sample guide vehicles cannot be booked. From **Enquiries**, check the verified vehicle and final quote before confirming a booking. Messages, customers, bookings, the homepage and About carousels, FAQs, services, contact information and activity are managed from the dashboard. Use **Export CSV** in Enquiries to export up to the most recent 10,000 entries.

## Test on a phone over the same Wi-Fi

1. Connect the Windows PC and phone to the same trusted Wi-Fi. On Windows, run `ipconfig` and find the Wi-Fi adapter’s IPv4 address.
2. Keep `BIND_HOST=0.0.0.0` or leave it unset. Leave `PUBLIC_ORIGIN` unset for the local Wi-Fi test. Start Lux Drive on the PC. If Windows Firewall prompts, allow Node.js on **Private networks**.
3. Open `http://<your-PC-IPv4>:3000` on the phone. MySQL can continue listening locally on the PC. The phone only needs the website port.

## Email and spam protection

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` according to your mail provider. Set `CONTACT_EMAIL` to the inbox for contact form alerts. Set your public business email separately under **Business and website settings**, or enter `BUSINESS_EMAIL` in the server environment. Set `PUBLIC_ORIGIN` to the URL customers use so password reset links point to the correct website.

For an existing installation, run `database/schema.sql` before starting this update. This creates the contact email queue alongside the existing records. New contact queries save the visitor confirmation and the business notification to that queue. The worker retries failed deliveries. In **Contact messages**, select **Retry Pending Emails** to send unsent emails for an earlier query after configuring SMTP.

For Gmail, use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, your full Gmail address as `SMTP_USER` and `SMTP_FROM`, and a Google App Password as `SMTP_PASS`. Google requires 2-Step Verification for App Passwords. Save the password only in your local `.env` or hosting secret settings. After saving the mail settings, run `npm.cmd run mail:verify` to test the SMTP connection and authentication, then restart the app. Submit a query using an address you can check to verify actual receipt. [Google App Passwords](https://support.google.com/accounts/answer/185833)

If your host blocks SMTP, configure the Brevo HTTPS option with `BREVO_API_KEY` and `BREVO_FROM`. Use an authorized sender and complete Brevo's sender and domain verification requirements. With both Brevo values present the app uses Brevo for all transactional mail. Run `npm.cmd run mail:verify` to check API authentication, then submit a test query and check the customer and admin inboxes. [Brevo transactional email](https://developers.brevo.com/docs/send-a-transactional-email)

For Google reCAPTCHA v2, register the website domain and set `RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`, and `REQUIRE_RECAPTCHA=true`. The app includes an expiring local challenge and database-backed request limits. Contact and enquiry forms save to MySQL first and report email acceptance after the configured mail provider accepts the message. Enable `REQUIRE_EMAIL_VERIFICATION=true` if you want to verify customer email ownership after configuring a real sender.

## Prepare for hosting

See [Hosting Lux Drive](HOSTING.md) for InfinityFree upload steps and deployment of the complete application.

- Use an HTTPS Node.js host and a private managed MySQL service. Configure `NODE_ENV=production`, `PUBLIC_ORIGIN=https://your-domain` and a unique `SESSION_SECRET`. Set the database host, user and password through the hosting provider's secret manager.
- Import the schema and seed content before starting the application. Set `SHOW_SAMPLE_INVENTORY=false` before accepting customer traffic. Enter the real fleet, exact terms, rates and availability in the dashboard.
- Use TLS for remote MySQL with `DB_SSL=true` and a trusted server certificate. Give the runtime account the four data permissions listed above.
- For optional administrator authenticator verification, set `REQUIRE_OWNER_MFA=true` and set `APP_SECURITY_KEY` to 64 random hexadecimal characters. Keep that encryption key stable. Use a proxy trust setting appropriate for the host.
- Set `UPLOAD_DIR` to a durable directory for the Node service. Back up the database and that directory. If you run multiple Node instances, use shared storage for uploaded assets and the same session key.
- Set the mail and CAPTCHA credentials and exercise a real contact message before opening the site to customers. Save the business address, public email, and phone under **Business and website settings**. The WhatsApp link uses the business phone. Add official profile URLs to make the corresponding footer logos clickable.
- The rental assistant uses database rates and verified policy text. Optional `OPENAI_API_KEY` enables classification of free-text questions. Classification does not set or invent prices or inventory. Keep personal data out of chat.
- Validate performance on the intended hosting plan before setting a daily traffic target. The code uses pooled database connections, indexed search, pagination and shared form rate limits.

The earlier PostgreSQL release and its data remain separate. The MySQL SQL files start with the existing directory and catalogue. They contain no customer records, historical enquiries or administrator credentials. Move any operational records you need through a reviewed migration before switching services. The static frontend archive requires the Express app for shared layouts, account access and live API features.

## What is in each archive

- **Complete Project** contains the website, backend, SQL scripts and Windows launcher.
- **Frontend** contains the HTML pages and components, CSS, vanilla JavaScript and assets.
- **Backend** contains the Express server, API routes, configuration, controllers, models, middleware and services. Extract alongside the matching frontend.
- **Database** contains the MySQL schema, development content and import instructions.
