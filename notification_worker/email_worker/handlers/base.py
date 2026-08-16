from abc import ABC, abstractmethod
from events.base import DomainEvent


class EventHandler(ABC):

    @abstractmethod
    def can_handle(self, event: DomainEvent) -> bool:
        pass

    @abstractmethod
    def handle(self, event: DomainEvent) -> None:
        pass
