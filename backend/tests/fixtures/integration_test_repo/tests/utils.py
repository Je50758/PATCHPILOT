"""Test utilities - same filename as src/utils.py."""


def create_mock_user():
    """Create a mock user for testing."""
    return {"id": 999, "name": "Test User"}


def assert_valid(obj):
    """Assert object is valid."""
    assert obj is not None
