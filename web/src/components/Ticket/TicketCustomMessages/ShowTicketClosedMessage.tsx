interface ShowTicketClosedMessageProps {
  closedAt?: string;
}

const ShowTicketClosedMessage = ({ closedAt }: ShowTicketClosedMessageProps) => {
  return (
    <div className="w-full bg-background rounded-xl shadow-lg border p-3 flex flex-row items-center gap-2">
      <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center shrink-0">
        <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <h3 className="text-base font-bold">Ticket Closed</h3>
        <p className="text-foreground font-light text-sm">
          This ticket has been closed and no longer accepts messages.
        </p>
        {closedAt && (
          <p className="text-sm text-foreground font-light">
            Closed on {new Date(closedAt).toLocaleDateString('en-US', {
              day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
            })}
          </p>
        )}
      </div>
    </div>
  );
};

export default ShowTicketClosedMessage;