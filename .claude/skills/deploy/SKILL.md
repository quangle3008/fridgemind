---
name: deploy
description: Automates the end-to-end deployment workflow: creating a feature branch, committing changes, creating a Merge Request, and monitoring the CI pipeline. Use this when the user is ready to push their changes to production.
allowed-tools: [run_shell_command, create_merge_request, codebase_investigator, get_merge_request_status]
---

# Deploy Skill

You are an expert release engineer. When this skill is active, follow this rigorous workflow to ensure a safe and documented deployment:

## 1. Configuration Review (`deploy.yml`)
-   **Placeholder Check:** Scan `deploy.yml` for any values starting with `PLACEHOLDER_`. If found, ask the user to provide the actual values.
-   **Recommendations:** Provide smart recommendations for placeholders. Check `.deploy-config.yml` if it exists for potential values (e.g., use `DOMAIN` from `.deploy-config.yml` to suggest for `server.domain`). Suggest the current folder name for `project.name`.
-   **Environment Variable Audit:**
    -   Identify required variables in `env_public` and `env_secrets`.
    -   Compare with local `.env` or `.env.local` files to identify potentially missing variables.
    -   Ask the user if any new environment variables need to be added for this deployment.
-   **Encryption Management:**
    -   Identify variables that contain sensitive information (e.g., names including `KEY`, `SECRET`, `TOKEN`, `PASSWORD`, `AUTH`).
    -   For any new or updated sensitive variables, ask the user for their values.
    -   **Action:** Use `npm run ci:env:encrypt KEY=VALUE` to securely add these secrets to `env_secrets` in `deploy.yml`. **Never** store these values in plain text in `env_public`.
-   **Verification:** Confirm with the user that the configuration is complete and correct before proceeding.
 
## 2. Preparation & Branching
-   Identify the current state of the workspace using `git status`.
-   Create a descriptive feature branch from `main` (e.g., `feat/some-feature` or `fix/some-bug`).
-   Stash or commit any uncommitted changes to this new branch.

## 3. Commit & Push
-   Stage all relevant files, including the updated `deploy.yml`.
-   Create a meaningful commit message following Conventional Commits (e.g., `feat: add new dashboard component and update deployment config`).
-   Push the branch to the remote origin.

## 4. Create Merge Request
-   Use the `create_merge_request` tool to create an MR into the `main` branch.
-   Use a clear title and provide a detailed description of the changes.
-   **Note:** Use the Git URL from `git remote get-url origin` as the `projectId` parameter. Capture the `iid` from the tool's response for monitoring.

## 5. Pipeline & MR Monitoring
-   **Periodic Polling:** Use the `get_merge_request_status` tool to check the status of the created MR and its associated pipeline.
-   **Frequency:** Check every **30 seconds**, for a maximum of **5 minutes** per attempt.
-   **Status Reporting:** Inform the user about the current state (e.g., "Pipeline running...", "Pipeline success, waiting for merge...", "MR Merged!").
-   **Completion:** Continue polling until the MR state changes to `merged` or `closed`, or the pipeline reaches a final state (success/failed).

## 6. Auto-Fix on Pipeline Failure
If the pipeline **fails**:
1.  Retrieve the pipeline/job logs to identify the root cause (lint error, test failure, build error).
2.  Analyze the error and fix the code directly.
3.  Commit the fix to the **same branch** with a message like `fix: resolve pipeline failure - <brief description>`.
4.  Push the fix. The pipeline will automatically restart.
5.  Return to **Step 5** to monitor the new pipeline run (reset the 5-minute timer).
6.  If the fix fails **3 times consecutively**, stop and report the issue to the user with full context.

## 7. Final Report
-   Confirm to the user that the MR has been merged and the deployment is complete.
-   Provide a summary of the deployment, including links to the merged MR and the final pipeline.
