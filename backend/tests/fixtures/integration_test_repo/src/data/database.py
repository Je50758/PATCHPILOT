"""Database module for integration testing."""
from ..utils import Logger


class Database:
    """Simple database class."""
    
    def __init__(self):
        self.logger = Logger()
        self.connection = None
    
    def connect(self) -> None:
        """Connect to database."""
        self.logger.log("Connecting to database...")
        self.connection = "connected"
    
    def query(self, sql: str) -> list:
        """Execute a query."""
        self.logger.log(f"Executing: {sql}")
        return []
