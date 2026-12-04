"""User service for integration testing."""
from ..data.database import Database
from ...common.base import BaseService


class UserService(BaseService):
    """User service implementation."""
    
    def __init__(self):
        super().__init__()
        self.db = Database()
    
    def get_user(self, user_id: int):
        """Get a user by ID."""
        self.db.connect()
        return self.db.query(f"SELECT * FROM users WHERE id = {user_id}")
    
    def create_user(self, name: str):
        """Create a new user."""
        return {"name": name, "id": 123}
