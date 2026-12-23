import { EmptyState } from "../empty-state";
import { MessageCircle } from "lucide-react";

export default function ChatsIndexPage() {
  return (
    <EmptyState
      icon={MessageCircle}
      title="Select a conversation"
      description="Pick a conversation from the list, or start a new one."
    />
  );
}
