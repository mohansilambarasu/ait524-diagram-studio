"""Private, immutable daily slots shared by Vercel workers."""
from datetime import datetime, timezone

class Limit(Exception):
    pass

def next_slot(now, entries, daily, per_minute):
    count=len(entries)
    if count>=daily:
        raise Limit('Drawing limit reached. Please try again tomorrow (UTC).')
    start=now.replace(second=0,microsecond=0)
    if sum(item.uploaded_at >= start for item in entries)>=per_minute:
        raise Limit('Drawing limit reached. Please try again in a minute.')
    return count+1

def reserve_blob(daily, per_minute):
    from vercel.blob.sync import query_blobs, put_blob
    now=datetime.now(timezone.utc)
    prefix=f'quota/{now.date()}/'
    entries=list(query_blobs(prefix=prefix))
    slot=next_slot(now,entries,daily,per_minute)
    # Concurrent workers choosing the same slot must never both proceed.
    put_blob(f'{prefix}{slot:04d}',b'1',access='private',
             add_random_suffix=False,allow_overwrite=False)
    return daily-slot
