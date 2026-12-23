import { ConversationList } from "./conversation-list";

export default function ChatsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full">
      <ConversationList />
      <div className="flex-1">{children}</div>
    </div>
  );
}
