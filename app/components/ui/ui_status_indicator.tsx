export default function StatusIndicator({ status }: { status: string }) {
    const statusText = {
      saving: 'Saving...',
      saved: 'Saved',
      error: 'Error saving — local copy kept',
      conflict: 'Changed elsewhere — local copy kept',
      idle: ''
    }[status];

    if (!statusText) return null;

    return (
      <div className="text-sm text-subtle">
        {statusText}
      </div>
    );
}