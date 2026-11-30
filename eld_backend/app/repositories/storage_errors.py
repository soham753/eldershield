"""Errors raised when a database operation cannot be confirmed."""


class StorageUnavailable(Exception):
    """The selected database could not complete an operation."""

    def __init__(self):
        super().__init__("Storage unavailable; operation not confirmed.")
