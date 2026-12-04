"""Utility module for integration testing."""


def format_message(msg: str) -> str:
    """Format a message for display."""
    return f"[INFO] {msg}"


class Logger:
    """Simple logger class."""
    
    def log(self, message: str) -> None:
        """Log a message."""
        print(format_message(message))
