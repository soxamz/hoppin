"""Native worker process. Claim jobs from PostgreSQL and run periodic cleanup."""

import logging
from multiprocessing.synchronize import Event
from time import monotonic

from .tasks import (
    claim_next,
    maintain,
    process_exact_duplicate_job,
    process_organization,
)

logger = logging.getLogger(__name__)


def run_worker(stop: Event, wake: Event):
    logging.basicConfig(level=logging.INFO)
    logger.info("PostgreSQL media worker started")
    next_maintenance = 0.0
    while not stop.is_set():
        try:
            # Clear before the claim so a concurrent API wake is never lost.
            wake.clear()
            if monotonic() >= next_maintenance:
                next_maintenance = monotonic() + 60
                maintain()
            if stop.is_set():
                break
            job = claim_next()
            if job:
                if job[5] == "organize":
                    process_organization(job)
                else:
                    process_exact_duplicate_job(job[:5])
                continue
        except Exception as error:
            # The persisted attempt, not this process, determines retry state.
            logger.warning("Worker operation will retry (%s)", type(error).__name__)
        wake.wait(timeout=5)
