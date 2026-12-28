import React, { useState } from 'react';
import { ArrowLeft, MessageSquare, Mail, Calendar, X, Hash } from 'lucide-react';
import { useSynergi } from '../context/SynergiContext';
import { Toggle } from '../components/Toggle';
import type { NotificationApp } from '../types';

const FILTER_APPS: NotificationApp[] = ['WhatsApp', 'Messages (SMS)', 'Gmail', 'Calendar', 'Slack'];

export const NotificationsScreen: React.FC = () => {
  const {
    notifications,
    activeDevice,
    settings,
    toggleNotifFilter,
    replyToNotification,
    dismissNotification,
    clearAllNotifications,
    restoreAllNotifications,
    navigate,
    pushToast,
  } = useSynergi();

  const [replies, setReplies] = useState<Record<string, string>>({});

  const visible = notifications.filter((n) => !n.dismissed && settings.notifFilters[n.app] !== false);

  const renderAppIcon = (app: NotificationApp) => {
    if (app === 'WhatsApp' || app === 'Messages (SMS)') return <MessageSquare className="w-5 h-5" />;
    if (app === 'Gmail') return <Mail className="w-5 h-5" />;
    if (app === 'Slack') return <Hash className="w-5 h-5" />;
    return <Calendar className="w-5 h-5" />;
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-5xl w-full">
      <header className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            aria-label="Back to Screen Mirror"
            onClick={() => navigate('mirror')}
            className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant text-on-surface flex items-center justify-center hover:border-primary transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-lg text-on-surface">Live Phone Notifications</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Reply to messages and manage mirrored Android alerts from {activeDevice?.name ?? 'your connected phone'}.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={clearAllNotifications}
          className="px-4 py-2 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-lg text-on-surface transition-colors"
        >
          Clear All
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        {/* Notification Stream */}
        <section className="lg:col-span-8 flex flex-col gap-gutter-md">
          <div className="px-4 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/65 text-[12.5px] text-on-surface-variant flex items-center justify-between gap-3 flex-wrap">
            <span>
              Notifications received on your unlocked phone appear here live. If no notifications arrive, check and turn on notifications for <strong className="text-on-surface">SYNERGi Shift</strong> in your phone &amp; computer System Settings.
            </span>
          </div>
          {visible.length === 0 ? (
            <div className="glass-panel border border-dashed border-outline-variant rounded-xl p-12 text-center text-on-surface-variant flex flex-col items-center gap-3">
              <span className="font-headline text-title-md text-on-surface">No notifications yet</span>
              <span className="text-body-sm max-w-xs">
                Real notifications from your paired Android phone will appear here once Notification Access is enabled.
              </span>
              {notifications.some((n) => n.dismissed) && (
                <button
                  type="button"
                  onClick={restoreAllNotifications}
                  className="px-4 py-1.5 rounded-full bg-surface-container border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
                >
                  Restore Dismissed
                </button>
              )}
            </div>
          ) : (
            visible.map((notif) => (
              <article
                key={notif.id}
                className={`glass-panel border rounded-xl p-gutter-lg flex flex-col gap-gutter-md ${
                  notif.canReply && !notif.repliedText ? 'border-primary/35' : 'border-outline-variant'
                }`}
              >
                <div className="flex items-start justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-md">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        notif.accent === 'secondary'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container-low text-primary'
                      }`}
                    >
                      {renderAppIcon(notif.app)}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-headline text-title-md text-on-surface">{notif.title}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant">{notif.timeLabel}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismissNotification(notif.id)}
                    className="text-on-surface-variant hover:text-on-surface"
                  >
                    <X className="w-[18px] h-[18px]" />
                  </button>
                </div>

                <p className="font-body text-body-md text-on-surface">{notif.body}</p>

                {notif.repliedText && (
                  <div className="px-3.5 py-2 rounded-lg bg-secondary-container/60 border border-secondary/30 text-body-sm text-on-secondary-container">
                    <span className="font-semibold">Replied:</span> {notif.repliedText}
                  </div>
                )}

                {notif.canReply ? (
                  <div className="flex items-center gap-gutter-sm flex-wrap sm:flex-nowrap">
                    <input
                      type="text"
                      value={replies[notif.id] ?? ''}
                      onChange={(e) => setReplies((prev) => ({ ...prev, [notif.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && replies[notif.id]?.trim()) {
                          replyToNotification(notif.id, replies[notif.id]);
                          setReplies((prev) => ({ ...prev, [notif.id]: '' }));
                        }
                      }}
                      placeholder="Reply from Laptop..."
                      className="flex-1 min-w-[160px] px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant focus:border-primary focus:outline-none font-body text-body-md text-on-surface placeholder:text-on-surface-variant"
                    />
                    <button
                      type="button"
                      onClick={() => navigate('mirror')}
                      className="px-3.5 py-2 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface transition-colors whitespace-nowrap"
                    >
                      Mirror
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!replies[notif.id]?.trim()) return;
                        replyToNotification(notif.id, replies[notif.id]);
                        setReplies((prev) => ({ ...prev, [notif.id]: '' }));
                      }}
                      className="px-5 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label text-label-lg transition-colors"
                    >
                      Send
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        pushToast(`Opening Mirror to operate "${notif.title}"`, 'info');
                        navigate('mirror');
                      }}
                      className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface"
                    >
                      View in Mirror
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissNotification(notif.id)}
                      className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary font-label text-label-sm text-on-surface-variant"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </section>

        {/* Per-App Sync Filters */}
        <aside className="lg:col-span-4 glass-panel border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md h-fit">
          <h2 className="font-headline text-title-lg text-on-surface">App Sync Filters</h2>
          <div className="flex flex-col divide-y divide-outline-variant">
            {FILTER_APPS.map((app) => (
              <div key={app} className="flex items-center justify-between py-gutter-sm">
                <span className="font-body text-body-md text-on-surface">{app}</span>
                <Toggle
                  size="sm"
                  checked={settings.notifFilters[app] !== false}
                  onChange={() => toggleNotifFilter(app)}
                  ariaLabel={`Toggle ${app} notifications`}
                />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
