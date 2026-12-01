-- Run once per member with the psql that ships with the PostgreSQL Windows installer:
--   psql -U postgres -v db_password='<your local password>' -f database/create-local-databases.sql
-- The password is passed on the command line, so it is never stored in this file.
-- Put the same password in backend/.env as DB_PASSWORD.

SELECT 'CREATE ROLE medichannel LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'medichannel')\gexec

ALTER ROLE medichannel WITH LOGIN PASSWORD :'db_password';

SELECT 'CREATE DATABASE medichannel OWNER medichannel ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'medichannel')\gexec

SELECT 'CREATE DATABASE medichannel_test OWNER medichannel ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'medichannel_test')\gexec
