# backend/app/rules/six_day_engine.py
from datetime import date

def evaluate_six_day_allowance(
    source_saturday: date,
    worked_dates: list[date],
    leave_dates: list[date]
):
    """
    Applies your CONFIRMED rules.
    """

    # Must start from 1/3/5 Saturday
    if source_saturday.weekday() != 5:
        return "revoked", "Not a valid Saturday"

    # Any non-comp-off leave cancels
    if leave_dates:
        return "revoked", "Leave taken during evaluation window"

    # Count unique worked days including Saturday
    unique_worked = set(worked_dates)
    unique_worked.add(source_saturday)

    if len(unique_worked) >= 6:
        return "approved", None

    return "pending", None
