from datetime import datetime

from app.models import Appointment


def expire_stale_requests(session):
    """Cancel open requests whose appointment time has already passed.

    Runs automatically when requests are listed or accepted, so no manual
    cleanup is needed. Returns how many requests were cancelled.
    """
    count = (
        session.query(Appointment)
        .filter(
            Appointment.status == 'Pending',
            Appointment.appointment_date < datetime.now(),
        )
        .update({'status': 'Cancelled'}, synchronize_session=False)
    )
    if count:
        session.commit()
    return count
