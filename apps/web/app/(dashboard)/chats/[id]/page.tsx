import { ChatWindow } from "./chat-window";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatWindow conversationId={id} />;
}
