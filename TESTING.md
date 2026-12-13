# Lux Drive test report

The project was tested in Chromium and against a real MySQL 8.4 server using isolated test records. The earlier published website and PostgreSQL database were left untouched.

| Area | Verified result |
| --- | --- |
| MySQL and catalogue | Schema imports. The directory exposes 45 unique pickup cities. The seeded catalogue has 25 sample vehicles, with no verified sample availability. |
| Search and availability | Pickup and destination selection, retained search context, price and specification filters, live rates, unavailable results, past-time rejection, and a verified rental window. |
| Layout and navigation | Twelve public and sign-in routes at 320, 360, 375, 390, 430, 768, 1024, 1366, 1440 and 1920 pixels. The mobile menu, all-city popup, city selection, service links and custom 404 were exercised. |
| Media and branding | Both four-slide carousels advance automatically. Reduced motion keeps them still. There is no slide counter. The complete hero vehicle stays visible. All 82 referenced images and logos responded, including the five footer icons and white Lux Drive mark. |
| Customer accounts | Registration prompts a separate sign-in and does not create a session. Duplicate account rejection, sign-in, password visibility, persistent session cookies, sign-out, profile, enquiry history and password reset were tested. Reset revokes old sessions and expires the token after use. |
| Administrator access | Password-only sign-in opens the dashboard when the optional authenticator is disabled, including for a previously enrolled account. Customer access is denied. Administrators can send password reset links. Customer records contain no password or hash fields. |
| Dashboard | Fleet creation, location assignment, rental rates, verified availability, city editing, FAQ editor, enquiry messaging and CSV export. |
| Enquiries and bookings | Browser quote submission, unique references, idempotent retry, customer and staff enquiry conversation, and administrator approval. Two simultaneous approvals for the same time produced one confirmed booking and one conflict. |
| Contact and mail | The contact form rejects a missing CAPTCHA and accepts a valid local challenge. It stores the query and both email jobs once. A controlled SMTP server accepted customer and team messages. An authenticated relay test also verified persistence across a restart, a temporary SMTP failure, and a successful retry without duplicating the accepted team notification. |
| Rental assistant | Customer sign-in and greeting, document guidance, stored rates and enquiry links. The assistant does not confirm bookings. |
| Local startup | Fresh ZIP extraction and dependency installation, Express startup and the MySQL health endpoint. Windows setup commands and LAN test steps are in README.md. |
| InfinityFree upload | Eight public routes at 320, 375, 768 and 1440 pixels, all 45 cities, filters, 25 sample vehicles, pagination, vehicle details and WhatsApp quote links. Chromium reported no errors, and the catalogue made no requests to the Express API. Tested with a local static server. |
| HTTPS email option | Verified the Brevo request format, provider acceptance, API authentication failure, network failure and missing message confirmation using simulated responses. |

## Deployment dependencies

Live inventory needs confirmed vehicle, rate and availability records. The full public launch should run with sample inventory disabled. Production mail, Google reCAPTCHA and optional OpenAI credentials must be supplied to test those providers against the real domain. This release was tested with local servers. InfinityFree, Render, a managed MySQL connection and real email inboxes still need testing after deployment. The Windows batch launcher, physical phone connection and other browser engines were not exercised in the Linux test environment. Existing PostgreSQL customer accounts, enquiries and booking history were not imported into this new MySQL installation.
