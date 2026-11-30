"""LangGraph AgentState definition mirroring Voicera assistant_llm_backend."""

from typing import Annotated, NotRequired, TypedDict, Any
from langchain_core.messages import BaseMessage
from langgraph.graph import add_messages


def messages_reducer(
    left: list[BaseMessage],
    right: list[BaseMessage] | BaseMessage,
) -> list[BaseMessage]:
    return add_messages(left, right)


class AgentState(TypedDict):
    messages: Annotated[list[BaseMessage], messages_reducer]
    chat_id: str
    chat_name: str
    language: str
    user_msg: str | None
    ai_msg: str | None
    previous_chat: list[dict]
    active_node: NotRequired[str | None]
    user_time: NotRequired[str | None]
    user_timezone: NotRequired[str | None]
    voice_call_mode: NotRequired[bool]
    db: NotRequired[Any]
    risk_level: NotRequired[str]
    category: NotRequired[str]
    indicators: NotRequired[list[dict]]
    recommended_actions: NotRequired[list[str]]
    suggested_replies: NotRequired[list[str]]
    providers_used: NotRequired[list[str]]
