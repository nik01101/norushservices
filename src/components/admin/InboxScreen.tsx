import { useState } from 'react';
import { format } from 'date-fns';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMessages, type ContactMessage } from '@/lib/admin-bookings';
import { inShopTime } from '@/lib/booking-slots';
import { cn } from '@/lib/utils';
import { ContactActions, Empty, FilterChip, LoadError, Loading, ScreenTitle } from './parts';

const MESSAGES_PER_PAGE = 25;

interface InboxScreenProps {
  unread: { messages: ContactMessage[] | null; error: boolean };
  onMarkAsRead: (id: string) => void;
}

export function InboxScreen({ unread, onMarkAsRead }: InboxScreenProps) {
  const [showRead, setShowRead] = useState(false);
  const [count, setCount] = useState(MESSAGES_PER_PAGE);
  const all = useMessages(showRead ? count : 0);

  const error = showRead ? all.error : unread.error;
  const messages = showRead ? all.messages?.filter((m) => m.status === 'read') : unread.messages;
  const hasMore = showRead && all.hasMore;
  const newCount = unread.messages?.length ?? 0;

  return (
    <>
      <ScreenTitle title="Inbox">Messages from the contact form</ScreenTitle>
      <div className="mb-4 flex gap-2" role="group" aria-label="Show">
        <FilterChip isOn={!showRead} onClick={() => setShowRead(false)}>New{newCount > 0 && ` (${newCount})`}</FilterChip>
        <FilterChip isOn={showRead} onClick={() => setShowRead(true)}>Read</FilterChip>
      </div>
      {error && <LoadError what="your messages" />}
      {!messages ? !error && <Loading /> : !messages.length ? <Empty>{showRead ? 'No read messages here.' : 'No new messages.'}</Empty> : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {messages.map((msg) => (
            <article key={msg.id} className={cn('min-w-0 rounded-xl border bg-background p-4', msg.status === 'unread' && 'border-primary')}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words font-body text-base font-semibold">{msg.name}</h2>
                {msg.status === 'unread' && <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-[#402D29]">New</span>}
              </div>
              <div className="text-xs text-muted-foreground">
                {msg.createdAt ? format(inShopTime(msg.createdAt), "MMM d, yyyy 'at' h:mm a") : 'No date'}
              </div>
              <div className="my-3 whitespace-pre-wrap break-words text-sm">{msg.message}</div>
              <ContactActions name={msg.name} phone={msg.phone} email={msg.email} />
              {msg.status === 'unread' && (
                <Button variant="ghost" className="mt-2 h-11 w-full" onClick={() => onMarkAsRead(msg.id)}>
                  <CheckCircle aria-hidden /> Mark as read
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
      {hasMore && <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setCount((n) => n + MESSAGES_PER_PAGE)}>Show older messages</Button>}
    </>
  );
}
