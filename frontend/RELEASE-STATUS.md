# Release 2.1.0 — Fresh project configuration

Based on RTDB 2.0.0. Replaces old hard-coded Firebase project binding with an explicit .env configuration workflow. Adds validation, public-only browser configuration generation and project-target checks. Existing RTDB security rules and website features retained. Old project configuration removed, and no live credentials supplied. Local tests and a fixture build are checked; no real project is configured in the distributed package. Emulator and live tests must pass on the user's machine before deployment. No live changes made.
