-- Empties every table when a test context starts. Refuses to run unless the database name ends
-- in _test, so a wrong TEST_DB_URL can never wipe a real database. TRUNCATE does not fire the
-- row-level audit_logs trigger, so the append-only rule still holds for normal updates and deletes.
DO 'BEGIN
  IF current_database() NOT LIKE ''%\_test'' THEN
    RAISE EXCEPTION ''test-reset.sql only runs on a database whose name ends in _test'';
  END IF;
  TRUNCATE TABLE audit_logs, chat_messages, notifications, feedback, consultations, appointments,
    sessions, doctors, rooms, specialisations, notices, patients, users RESTART IDENTITY CASCADE;
END;';
