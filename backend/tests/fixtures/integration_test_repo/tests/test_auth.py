"""Auth tests."""
from .utils import create_mock_user, assert_valid
from ..src.api.auth_api import AuthAPI


def test_login():
    """Test login functionality."""
    api = AuthAPI()
    result = api.login("user", "pass")
    assert_valid(result)


def test_user_profile():
    """Test user profile retrieval."""
    api = AuthAPI()
    user = api.get_user_profile(1)
    mock = create_mock_user()
    assert user is not None
