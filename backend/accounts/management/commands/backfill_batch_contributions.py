from django.core.management.base import BaseCommand
from django.db import transaction
from accounts.models import WasteToFertilizerBatch, BatchContribution
from accounts.views import get_pickup_task_waste_value

class Command(BaseCommand):
    help = "Find completed batches with zero contributions and backfill them based on their pickup tasks."

    def handle(self, *args, **options):
        self.stdout.write("Searching for completed batches with zero contributions...")
        
        # Find completed batches with no contributions
        completed_batches = WasteToFertilizerBatch.objects.filter(status='completed')
        batches_to_fix = []
        for batch in completed_batches:
            if not batch.contributions.exists():
                batches_to_fix.append(batch)
                
        if not batches_to_fix:
            self.stdout.write(self.style.SUCCESS("All completed batches have contributions. No backfill needed."))
            return

        self.stdout.write(f"Found {len(batches_to_fix)} batches to fix: {[b.id for b in batches_to_fix]}")

        success_count = 0
        failure_count = 0

        with transaction.atomic():
            for batch in batches_to_fix:
                pickup = batch.pickup_task
                if not pickup:
                    self.stdout.write(self.style.WARNING(f"Batch #{batch.id} has no pickup_task linked. Skipping."))
                    failure_count += 1
                    continue

                try:
                    # Determine verified quantity
                    if hasattr(pickup, 'verification') and pickup.verification is not None:
                        verified_qty = pickup.verification.actual_quantity
                    else:
                        verified_qty = pickup.actual_quantity_collected if pickup.actual_quantity_collected is not None else pickup.estimated_quantity

                    if verified_qty is None:
                        self.stdout.write(self.style.WARNING(f"Pickup task #{pickup.id} for Batch #{batch.id} has no quantity. Skipping."))
                        failure_count += 1
                        continue

                    # Calculate contribution value
                    contrib_value = get_pickup_task_waste_value(pickup)

                    # Create the BatchContribution link
                    contribution, created = BatchContribution.objects.get_or_create(
                        pickup_task=pickup,
                        defaults={
                            'batch': batch,
                            'provider': pickup.provider,
                            'verified_quantity_kg': verified_qty,
                            'contribution_value': contrib_value
                        }
                    )
                    
                    if created:
                        self.stdout.write(self.style.SUCCESS(
                            f"Created contribution for Batch #{batch.id} linked to Pickup #{pickup.id}. "
                            f"Quantity: {verified_qty} kg, Value: {contrib_value}"
                        ))
                    else:
                        self.stdout.write(self.style.WARNING(
                            f"Contribution already exists for Pickup #{pickup.id} but was not linked to Batch #{batch.id}. Updating link."
                        ))
                        contribution.batch = batch
                        contribution.save()
                    
                    success_count += 1
                except Exception as e:
                    self.stdout.write(self.style.ERROR(f"Failed to backfill Batch #{batch.id}: {e}"))
                    failure_count += 1

        self.stdout.write(self.style.SUCCESS(f"Backfill finished. Successes: {success_count}, Failures: {failure_count}"))
