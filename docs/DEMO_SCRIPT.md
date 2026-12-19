# Demo script (about 10 minutes)

**Before you start:**
- Start the backend and the frontend (see the README).
- Open http://localhost:4200.
- For a clean run, go to **Trade exceptions** and click **Reload demo trades**.

Say this once, at the start: *"Everything here is fictional data. The AI agents are simulated with fixed rules, so they show the workflow, not real AI results."*

## 1. Executive dashboard (2 min)

- Point at the **countdown**: the time left until the desk's end-of-day cut-off. The rail shows each market's cut-off and the exceptions still open against it.
- Walk across the KPI tiles: trades processed, settled, unmatched, failed, critical exceptions, high-risk exposure.
- Click **Fixed income**. Every figure and chart updates. Then switch back to **All assets**.
- Scroll to the **priority queue**. Click a trade to open it in the blotter.

## 2. Trade exceptions (2 min)

- Show the filters. Search for `TRD-48476` and open it.
- In the detail panel, show **Our booking vs counterparty**: the failed field is highlighted, with its source.
- Close the panel. Click **Download sample CSV** to show the file format.
- Optional: upload a CSV with one bad price. Every problem is listed by row and column, and nothing is loaded.

## 3. Agent workflow (2 min)

- Go to **Agent workflow** and click **Run investigation**.
- As each agent lights up, read out its input, output and simulated execution time.
- Expand **View output** on the Root Cause Detective.
- When the run finishes, click **Open findings**.

## 4. Investigation center (1.5 min)

- Findings are sorted by risk. Select the P1 failed settlement.
- Open the **Root cause** tab. Confirmed facts (from the data) sit on the left; hypotheses (none confirmed) sit on the right. Below them is the information still needed.
- Open the **Settlement risk** tab to show how the score breaks down: type, value and urgency.

## 5. Resolution queue (1.5 min)

- Enter a reviewer name.
- **Approve** one item, with a comment. Point out the notice: *this updates only the local prototype.*
- **Reject** another. A reason is required.
- On the approved item, click **Mark resolved**.
- Show the **audit trail**: every action, who did it, and when.

## 6. Executive report (1 min)

- Open **Executive report**. Walk through the eight sections, from the executive summary to the audit trail.
- Click **Markdown** or **CSV** to export, or **Print or save as PDF**.

## Close

*"The agents sit behind one interface. Connecting a real, approved AI platform means writing one adapter. The screens, workflow, approvals and audit trail stay the same. The open questions for that step are in the Workbench integration specification."*
