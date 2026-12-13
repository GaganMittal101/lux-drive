# Import the Lux Drive database

Use MySQL Server 8.4 LTS. Sign in to Workbench with an account that can create the database and tables. Run `schema.sql` first and `sample-data.sql` second.

For an existing Lux Drive database, run the updated `schema.sql` again to add the contact email queue. Existing messages and accounts are preserved. Earlier messages can be retried from the admin dashboard after SMTP has been configured.

From Command Prompt with the MySQL CLI on PATH, use these commands. MySQL prompts for the administration password.

```cmd
mysql -u root -p < schema.sql
mysql -u root -p < sample-data.sql
```

Verify the directory and guide sample counts in Workbench.

```sql
USE lux_drive_db;
SELECT COUNT(*) AS pickup_cities FROM cities;
SELECT COUNT(*) AS guide_vehicles FROM vehicles WHERE is_sample = TRUE;
SELECT COUNT(*) AS verified_inventory FROM vehicles WHERE active AND NOT is_sample;
```

A fresh import has 45 pickup cities, 25 sample guide vehicles and zero verified live vehicles. Sample guide rates come from the original Lux Drive Jaipur estimates. The scripts do not create any user accounts or bookings.

Create a dedicated application account with SELECT, INSERT, UPDATE and DELETE privileges for this database. Configure its credentials in the project's private `.env`. Keep the administration password in MySQL's own administration workflow.
