# Hosting Lux Drive

| What you want to publish | What to use | Address |
| --- | --- | --- |
| Vehicle catalogue, 45-city search, contact details and WhatsApp quotes | InfinityFree upload ZIP | `https://luxdrive.wuaze.com` |
| Customer accounts, admin dashboard, live fleet, enquiries and email | Complete project on Node.js 22+ with MySQL 8.4 | A free `onrender.com` address from Render, or a custom domain you own |

`luxdrive.wuaze.com` and Render’s `onrender.com` addresses are provider subdomains. A custom address such as `luxdrive.com` requires a separate domain registration if the name is available, with recurring renewal fees in most cases.

## Upload the public catalogue to InfinityFree

1. Extract `Lux-Drive-InfinityFree-Upload.zip` on your computer. You should see `index.html`, `.htaccess`, `assets`, `css`, `js`, `data` and the page folders.
2. Open the `luxdrive.wuaze.com` domain in InfinityFree and select **File Manager**. Open the `htdocs` directory assigned to that domain. Back up any existing site files before replacing them.
3. Upload the extracted files and folders directly to `htdocs`. The result should include `htdocs/index.html`. If File Manager skips whole folders or dotfiles, use FileZilla with the FTP details in your account. The supplied `.htaccess` sets the default page and custom 404. Keep database imports, project source and private configuration on your computer or Node.js host.
4. Open `https://luxdrive.wuaze.com` in a private browser window. Open **Our Solutions**, pick Jaipur and check that **Ask for a Quote** opens the correct WhatsApp conversation. This edition is a public catalogue snapshot. The verified rate and availability come from the rental team, and updates require uploading a new snapshot.

InfinityFree’s free hosting runs PHP and serves static files. The complete Lux Drive project needs a host that runs a persistent Node.js process. [InfinityFree Node.js support](https://forum.infinityfree.com/t/can-i-use-node-js-apps-on-my-site/63748) · [InfinityFree FTP guide](https://forum.infinityfree.com/t/how-to-upload-files-with-ftp/49306)

## Deploy the complete app on Render

1. Arrange a MySQL 8.4 service reachable from Render over TLS. Aiven offers a paid managed MySQL Developer plan and has retired its free MySQL plan for new services. Check the MySQL version and billing in your service dashboard. With the database administration account, import `database/schema.sql`, then `database/sample-data.sql` using MySQL Workbench. Create a separate runtime account with `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `lux_drive_db`. [Aiven MySQL plan](https://aiven.io/free-mysql-database)
2. Extract `Lux-Drive-Complete-Project.zip` and put the contents of its `Lux-Drive` folder into a private Git repository. Keep `.env`, passwords and real customer data outside the repository. The repository root should contain `package.json`.
3. In Render select **New → Web Service**, connect the repository and select **Node**. Enter `npm ci` as the build command and `npm start` as the start command. Select **Free** for a trial and set `/api/health` as the health-check path. [Render Web Services](https://render.com/docs/web-services)
4. Open the service’s environment settings and enter the following values. Use the HTTPS address assigned by Render for `PUBLIC_ORIGIN`.

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `PUBLIC_ORIGIN` | Your assigned `https://…onrender.com` address |
   | `SESSION_SECRET` | A random secret of at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` | Your MySQL connection settings |
   | `DB_NAME` | `lux_drive_db` |
   | `DB_SSL` | `true` |
   | `DB_SSL_CA_BASE64` | If your database provider supplies a private CA, encode its PEM file with `node -e "console.log(require('fs').readFileSync('ca.pem').toString('base64'))"` |
   | `TRUST_PROXY_HOPS` | `1` |
   | `SHOW_SAMPLE_INVENTORY` | `false` for public use |
   | `REQUIRE_OWNER_MFA` | `false` for email-and-password admin sign-in |
   | `CONTACT_EMAIL` | The inbox that should receive customer queries |
   | `BREVO_API_KEY`, `BREVO_FROM` | A Brevo API key and authorized sender email for confirmations and password resets |

5. In a local terminal, configure `.env` with the remote database settings and run `npm.cmd ci` followed by `npm.cmd run admin`. Set your own password in the private prompt when creating the administrator. Sign in at `/admin/login` on the Render address and add verified vehicles, prices, photos and pickup locations. Use images bundled in the repository on Render Free. Dashboard uploads to the local disk may disappear after a restart, deploy or idle interval. [Render Free limits](https://render.com/docs/free)
6. Open `/api/health` on the deployed site and look for `{"status":"ready","database":"MySQL"}`. Register a test customer, sign in and send a test query. Verify receipt in the customer and admin inboxes. Render Free blocks the standard SMTP ports. The Brevo option sends through HTTPS after you configure its sender and authentication. Render Free also sleeps after 15 minutes of inactivity. [Brevo transactional email](https://developers.brevo.com/docs/send-a-transactional-email) · [Render Free limits](https://render.com/docs/free)

## A free VM for the full app

If you need both Node.js and MySQL without paying for a managed database, consider an Oracle Cloud Always Free VM, subject to capacity and eligibility in your region. Install Node.js and MySQL on the VM, use the project’s local database setup with MySQL listening on the loopback interface, and run `npm start` as a system service. Place the app behind an HTTPS reverse proxy, configure your own DNS address, and back up MySQL and uploaded images. Check Oracle’s current free resource and idle reclamation rules before relying on it for a public launch. [Oracle Cloud Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
