# kafka-python 2.0.2's vendored six does not expose six.moves on Python 3.12.
# Alias the real six.moves module so kafka-python imports succeed.
import sys

try:
    from six import moves as _six_moves
    sys.modules.setdefault("kafka.vendor.six.moves", _six_moves)
except Exception:
    pass
