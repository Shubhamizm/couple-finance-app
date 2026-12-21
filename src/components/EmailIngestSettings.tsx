import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Edit2,
  Filter,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import type { Bucket, Category, Expense } from '../types';
import { getCurrencySymbol } from '../constants/appConfig';
import { supabase } from '../utils/supabaseClient';
import {
  backfillMerchantRulesFromTransactions,
  deriveRulePattern,
} from '../utils/merchantRuleLearning';
import type { HapticOptions, HapticType } from '../utils/nativeHaptics';
import { FoldSwitch } from './FoldSwitch';

interface InboundMailboxRow {
  id: string;
  household_id: string;
  user_id: string;
  member_role: 'A' | 'B';
  provider: string;
  inbox_address: string;
  mode: 'auto_log' | 'review_alert';
  default_visibility: 'shared' | 'private';
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

interface MerchantRuleRow {
  id: string;
  household_id: string;
  pattern: string;
  normalized_merchant: string;
  category_name: string;
  default_tags: string[];
  default_ownership?: 'ours' | 'mine' | 'partner' | null;
  default_bucket_id?: string | null;
  hit_count: number;
  created_at: string;
  updated_at: string;
}

interface IngestEventRow {
  id: string;
  household_id: string;
  member_role: 'A' | 'B';
  provider: string;
  sender?: string | null;
  subject?: string | null;
  parsed_json?: {
    parsed?: {
      amount?: number;
      currency?: string;
      merchantRaw?: string;
      cardLast4?: string;
      categoryHint?: string;
      date?: string;
      txnType?: string;
    };
    autoTag?: {
      merchantClean?: string;
      categoryName?: string;
      tags?: string[];
    };
    code?: string;
  } | null;
  parse_method?: string | null;
  status: 'auto_logged' | 'pending_review' | 'skipped' | 'duplicate' | 'verification' | 'failed';
  error_message?: string | null;
  transaction_id?: string | null;
  created_at: string;
}

export interface EmailIngestSettingsProps {
  householdId?: string | null;
  currentUser: 'A' | 'B';
  profileId?: string | null;
  categories: Category[];
  buckets: Bucket[];
  expenses: Expense[];
  isLocalMode: boolean;
  hapticEnabled: boolean;
  triggerHaptic: (type?: HapticType, options?: HapticOptions) => void;
  showAlert: (title: string, message: string) => Promise<void>;
  showConfirm: (
    title: string,
    message: string,
    confirmText?: string,
    cancelText?: string,
    isDangerous?: boolean
  ) => Promise<boolean>;
  onOpenTransaction?: (expenseId: string) => void;
  activeView?: 'overview' | 'rules' | 'activity';
  onNavigateView?: (view: 'overview' | 'rules' | 'activity') => void;
}

const GMAIL_FILTER_QUERY =
  'from:(alerts@hdfcbank.net OR alerts@hdfcbank.bank.in OR credit_cards@icicibank.com OR credit_cards@icici.bank.in OR alerts@axisbank.com OR alerts@axis.bank.in OR hsbc@hsbc.bank.in OR creditcard.alerts@aubank.in OR donotreply@bobcard.in OR scapiacards@federalbank.co.in OR getonecard.app) -OTP -"one time password"';

const STATUS_STYLE_MAP: Record<
  IngestEventRow['status'],
  { label: string; bg: string; color: string; border: string }
> = {
  auto_logged: {
    label: 'Auto-Logged',
    bg: 'var(--semantic-positive-bg)',
    color: 'var(--semantic-positive)',
    border: 'var(--semantic-positive-border)',
  },
  pending_review: {
    label: 'Pending Review',
    bg: 'var(--accent-light)',
    color: 'var(--accent)',
    border: 'var(--accent-border)',
  },
  verification: {
    label: 'Verification',
    bg: 'var(--accent-light)',
    color: 'var(--primary)',
    border: 'var(--accent-border)',
  },
  duplicate: {
    label: 'Duplicate',
    bg: 'var(--bg-well)',
    color: 'var(--text-secondary)',
    border: 'var(--border-color)',
  },
  skipped: {
    label: 'Skipped',
    bg: 'var(--bg-well)',
    color: 'var(--text-muted)',
    border: 'var(--border-color)',
  },
  failed: {
    label: 'Failed',
    bg: 'var(--semantic-negative-bg)',
    color: 'var(--semantic-negative)',
    border: 'var(--semantic-negative-border)',
  },
};

function formatEventTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins >= 0 && diffMins < 1) return 'Just now';
  if (diffMins > 0 && diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours > 0 && diffHours < 24 && d.toDateString() === new Date().toDateString()) {
    return `${diffHours}h ago`;
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const sectionHeadingStyle: React.CSSProperties = {
  fontFamily: 'var(--font-sans)',
  color: 'var(--text-secondary)',
  fontSize: '0.88rem',
  fontWeight: 600,
  letterSpacing: '-0.01em',
  margin: 0,
  paddingLeft: '0.25rem',
};

const compactInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.58rem 0.78rem',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  background: 'var(--bg-well)',
  color: 'var(--text-primary)',
  fontSize: '0.86rem',
  fontFamily: 'var(--font-sans)',
  outline: 'none',
  boxSizing: 'border-box',
};

export const EmailIngestSettings: React.FC<EmailIngestSettingsProps> = ({
  householdId,
  currentUser,
  profileId,
  categories,
  buckets,
  expenses,
  isLocalMode,
  hapticEnabled,
  triggerHaptic,
  showAlert,
  showConfirm,
  onOpenTransaction,
  activeView = 'overview',
  onNavigateView,
}) => {
  const [mailboxes, setMailboxes] = useState<InboundMailboxRow[]>([]);
  const [rules, setRules] = useState<MerchantRuleRow[]>([]);
  const [events, setEvents] = useState<IngestEventRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showGmailGuide, setShowGmailGuide] = useState(false);
  const [updatingMailboxId, setUpdatingMailboxId] = useState<string | null>(null);

  // Add / Edit Rule state
  const activeCategories = categories.filter((c) => !c.isArchived);
  const activeBuckets = buckets.filter((b) => b.status === 'active');
  const defaultCategoryName =
    activeCategories.find((c) => c.name.toLowerCase() === 'groceries')?.name ||
    activeCategories[0]?.name ||
    'Misc';

  const [showAddRuleForm, setShowAddRuleForm] = useState(false);
  const [newPattern, setNewPattern] = useState('');
  const [newMerchant, setNewMerchant] = useState('');
  const [newCategoryName, setNewCategoryName] = useState(defaultCategoryName);
  const [newTags, setNewTags] = useState('');
  const [newBucketId, setNewBucketId] = useState('');
  const [isSavingRule, setIsSavingRule] = useState(false);
  const [isBackfilling, setIsBackfilling] = useState(false);

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editPattern, setEditPattern] = useState('');
  const [editMerchant, setEditMerchant] = useState('');
  const [editCategoryName, setEditCategoryName] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editBucketId, setEditBucketId] = useState('');

  const loadData = useCallback(
    async (silent = false) => {
      if (isLocalMode || !householdId) {
        setIsLoading(false);
        return;
      }
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      try {
        const [mbRes, rulesRes, eventsRes] = await Promise.all([
          supabase
            .from('inbound_mailboxes')
            .select('*')
            .eq('household_id', householdId)
            .order('member_role', { ascending: true }),
          supabase
            .from('merchant_rules')
            .select('*')
            .eq('household_id', householdId)
            .order('hit_count', { ascending: false })
            .order('updated_at', { ascending: false }),
          supabase
            .from('ingest_events')
            .select('*')
            .eq('household_id', householdId)
            .order('created_at', { ascending: false })
            .limit(20),
        ]);

        if (mbRes.error) console.warn('[EmailIngestSettings] mailboxes load error:', mbRes.error.message);
        if (rulesRes.error) console.warn('[EmailIngestSettings] rules load error:', rulesRes.error.message);
        if (eventsRes.error) console.warn('[EmailIngestSettings] events load error:', eventsRes.error.message);

        setMailboxes((mbRes.data as InboundMailboxRow[]) || []);
        setRules((rulesRes.data as MerchantRuleRow[]) || []);
        setEvents((eventsRes.data as IngestEventRow[]) || []);
      } catch (err) {
        console.warn('[EmailIngestSettings] Failed to load ingest settings:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [householdId, isLocalMode]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const handleCopy = async (key: string, value: string) => {
    triggerHaptic('light');
    const copied = await copyTextToClipboard(value);
    if (!copied) {
      await showAlert('Copy Failed', 'Could not copy to clipboard automatically. Please select and copy manually.');
      return;
    }
    setCopiedId(key);
    setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleToggleMailboxEnabled = async (mailbox: InboundMailboxRow, nextEnabled: boolean) => {
    setUpdatingMailboxId(mailbox.id);
    setMailboxes((prev) =>
      prev.map((m) => (m.id === mailbox.id ? { ...m, enabled: nextEnabled } : m))
    );
    const { error } = await supabase
      .from('inbound_mailboxes')
      .update({ enabled: nextEnabled, updated_at: new Date().toISOString() })
      .eq('id', mailbox.id);
    setUpdatingMailboxId(null);
    if (error) {
      setMailboxes((prev) =>
        prev.map((m) => (m.id === mailbox.id ? { ...m, enabled: mailbox.enabled } : m))
      );
      await showAlert('Update Failed', error.message || 'Could not update mailbox setting.');
    }
  };

  const handleChangeMailboxMode = async (
    mailbox: InboundMailboxRow,
    nextMode: 'review_alert' | 'auto_log'
  ) => {
    if (mailbox.mode === nextMode || !mailbox.enabled) return;
    triggerHaptic('light');
    setUpdatingMailboxId(mailbox.id);
    setMailboxes((prev) =>
      prev.map((m) => (m.id === mailbox.id ? { ...m, mode: nextMode } : m))
    );
    const { error } = await supabase
      .from('inbound_mailboxes')
      .update({ mode: nextMode, updated_at: new Date().toISOString() })
      .eq('id', mailbox.id);
    setUpdatingMailboxId(null);
    if (error) {
      setMailboxes((prev) =>
        prev.map((m) => (m.id === mailbox.id ? { ...m, mode: mailbox.mode } : m))
      );
      await showAlert('Update Failed', error.message || 'Could not update mailbox mode.');
    }
  };

  const parseTagList = (raw: string): string[] =>
    Array.from(
      new Set(
        raw
          .split(',')
          .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
          .filter(Boolean)
      )
    );

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdId) return;

    const normalizedPattern =
      deriveRulePattern(newPattern, newMerchant) || newPattern.trim().toLowerCase();
    const merchantDisplay = newMerchant.trim() || normalizedPattern;
    if (!normalizedPattern) {
      await showAlert('Invalid Pattern', 'Enter a merchant pattern (e.g. swiggy or 9611@ybl).');
      return;
    }

    setIsSavingRule(true);
    triggerHaptic('light');
    try {
      const { error } = await supabase.from('merchant_rules').upsert(
        {
          household_id: householdId,
          pattern: normalizedPattern,
          normalized_merchant: merchantDisplay,
          category_name: newCategoryName || defaultCategoryName,
          default_tags: parseTagList(newTags),
          default_bucket_id: newBucketId || null,
          hit_count: 1,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'household_id,pattern' }
      );

      if (error) {
        await showAlert('Could Not Save Rule', error.message);
        return;
      }

      setNewPattern('');
      setNewMerchant('');
      setNewCategoryName(defaultCategoryName);
      setNewTags('');
      setNewBucketId('');
      setShowAddRuleForm(false);
      await loadData(true);
    } finally {
      setIsSavingRule(false);
    }
  };

  const startEditingRule = (rule: MerchantRuleRow) => {
    triggerHaptic('light');
    setEditingRuleId(rule.id);
    setEditPattern(rule.pattern);
    setEditMerchant(rule.normalized_merchant);
    setEditCategoryName(rule.category_name);
    setEditTags((rule.default_tags || []).join(', '));
    setEditBucketId(rule.default_bucket_id || '');
  };

  const handleSaveEditRule = async (ruleId: string) => {
    if (!householdId) return;
    const normalizedPattern =
      deriveRulePattern(editPattern, editMerchant) || editPattern.trim().toLowerCase();
    const merchantDisplay = editMerchant.trim() || normalizedPattern;
    if (!normalizedPattern) {
      await showAlert('Invalid Pattern', 'Pattern cannot be empty.');
      return;
    }

    setIsSavingRule(true);
    triggerHaptic('light');
    try {
      const { error } = await supabase
        .from('merchant_rules')
        .update({
          pattern: normalizedPattern,
          normalized_merchant: merchantDisplay,
          category_name: editCategoryName || defaultCategoryName,
          default_tags: parseTagList(editTags),
          default_bucket_id: editBucketId || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', ruleId);

      if (error) {
        await showAlert('Update Failed', error.message);
        return;
      }

      setEditingRuleId(null);
      await loadData(true);
    } finally {
      setIsSavingRule(false);
    }
  };

  const handleDeleteRule = async (rule: MerchantRuleRow) => {
    const confirmed = await showConfirm(
      'Delete Auto-Tag Rule',
      `Remove rule "${rule.pattern}" → ${rule.normalized_merchant}?`,
      'Delete',
      'Cancel',
      true
    );
    if (!confirmed) return;

    triggerHaptic('medium');
    const { error } = await supabase.from('merchant_rules').delete().eq('id', rule.id);
    if (error) {
      await showAlert('Delete Failed', error.message);
      return;
    }
    setRules((prev) => prev.filter((r) => r.id !== rule.id));
  };

  const handleLearnFromHistory = async () => {
    if (!householdId || isBackfilling) return;
    triggerHaptic('light');
    setIsBackfilling(true);
    try {
      const insertedCount = await backfillMerchantRulesFromTransactions(supabase, {
        householdId,
        expenses,
        categories,
        existingPatterns: rules.map((r) => r.pattern),
      });
      if (insertedCount > 0) {
        await loadData(true);
        await showAlert(
          'Rules Learned',
          `Added ${insertedCount} new auto-tagging ${insertedCount === 1 ? 'rule' : 'rules'} from your past transactions.`
        );
      } else {
        await showAlert(
          'No New Rules Found',
          'All repeating merchants (2+ matching transactions with a consistent category) already have rules.'
        );
      }
    } catch (err: any) {
      await showAlert('Learning Failed', err?.message || 'Could not analyze past transactions.');
    } finally {
      setIsBackfilling(false);
    }
  };

  if (isLocalMode || !householdId) {
    return (
      <div className="fold-inner-card" style={{ padding: '1.5rem 1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem', textAlign: 'center' }}>
        <div className="fold-icon-squircle" style={{ width: '44px', height: '44px' }}>
          <Mail size={20} style={{ color: 'var(--primary)' }} />
        </div>
        <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Cloud Sync Required
        </span>
        <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.45, maxWidth: '280px' }}>
          Email Auto-Logging forwards bank alert emails to a private household inbox and syncs parsed transactions across devices. Switch to Cloud Sync mode to enable it.
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2rem', fontFamily: 'var(--font-sans)' }}>
      {activeView === 'overview' && (
        <>
          {/* SECTION 1: FORWARDING INBOXES */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <h4 style={sectionHeadingStyle}>Forwarding Inboxes</h4>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              void loadData(true);
            }}
            disabled={isRefreshing || isLoading}
            className="fold-tag-pill"
            style={{ cursor: 'pointer', padding: '0.24rem 0.55rem' }}
          >
            <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : undefined} />
            <span>Refresh</span>
          </button>
        </div>

        {isLoading ? (
          <div className="fold-inner-card" style={{ padding: '1.35rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
            <Loader2 size={16} className="animate-spin" />
            <span>Loading email settings...</span>
          </div>
        ) : mailboxes.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.94rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              No forwarding inbox provisioned yet
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.42 }}>
              Ask your household admin or check your inbound mailbox setup to generate your personal forwarding email address.
            </span>
          </div>
        ) : (
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            {mailboxes.map((mailbox, idx) => {
              const isMine = profileId ? mailbox.user_id === profileId : mailbox.member_role === currentUser;
              const isBusy = updatingMailboxId === mailbox.id;
              const isCopied = copiedId === `mb-${mailbox.id}`;

              return (
                <div
                  key={mailbox.id}
                  style={{
                    borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                    padding: '0.9rem 0.95rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0, flex: 1 }}>
                      <div className="fold-icon-squircle" style={{ width: '36px', height: '36px' }}>
                        <Mail size={17} style={{ color: isMine ? 'var(--primary)' : 'var(--text-secondary)' }} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span
                            className="fold-tag-pill"
                            style={{
                              background: isMine ? 'var(--accent-light)' : 'var(--bg-well)',
                              color: isMine ? 'var(--primary)' : 'var(--text-secondary)',
                              borderColor: isMine ? 'var(--accent-border)' : 'var(--border-color)',
                              padding: '0.14rem 0.48rem',
                              fontSize: '0.68rem',
                            }}
                          >
                            {isMine ? 'You' : 'Partner'}
                          </span>
                          {!isMine && (
                            <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
                              Read-only
                            </span>
                          )}
                        </div>
                        <span
                          style={{
                            fontFamily: 'var(--font-title)',
                            fontSize: '0.9rem',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={mailbox.inbox_address}
                        >
                          {mailbox.inbox_address}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopy(`mb-${mailbox.id}`, mailbox.inbox_address)}
                      className={isCopied ? 'fold-pill-navy' : 'fold-pill-slate'}
                      style={{ padding: '0.34rem 0.68rem', fontSize: '0.72rem', flexShrink: 0 }}
                    >
                      {isCopied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {isMine ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        flexWrap: 'wrap',
                        paddingTop: '0.15rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        <FoldSwitch
                          checked={mailbox.enabled}
                          compact
                          disabled={isBusy}
                          hapticEnabled={hapticEnabled}
                          ariaLabel="Toggle email forwarding inbox"
                          onChange={(next) => void handleToggleMailboxEnabled(mailbox, next)}
                        />
                        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: mailbox.enabled ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                          {mailbox.enabled ? 'Active' : 'Paused'}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '3px',
                          borderRadius: '11px',
                          background: 'var(--bg-well)',
                          opacity: mailbox.enabled ? 1 : 0.5,
                        }}
                      >
                        {(
                          [
                            { key: 'review_alert', label: 'Review Alert' },
                            { key: 'auto_log', label: 'Auto-Log' },
                          ] as const
                        ).map((opt) => {
                          const isSelected = mailbox.mode === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={!mailbox.enabled || isBusy}
                              onClick={() => void handleChangeMailboxMode(mailbox, opt.key)}
                              style={{
                                padding: '0.3rem 0.62rem',
                                borderRadius: '8px',
                                border: 'none',
                                background: isSelected ? 'var(--fold-navy-btn)' : 'transparent',
                                color: isSelected ? 'var(--fold-navy-btn-text)' : 'var(--text-secondary)',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                fontFamily: 'var(--font-sans)',
                                cursor: !mailbox.enabled || isBusy ? 'not-allowed' : 'pointer',
                                whiteSpace: 'nowrap',
                                transition: 'background 0.16s ease, color 0.16s ease',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span className="fold-tag-pill">
                        {mailbox.enabled ? 'Active' : 'Paused'}
                      </span>
                      <span className="fold-tag-pill">
                        {mailbox.mode === 'auto_log' ? 'Auto-Log' : 'Review Alert'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Expandable Gmail Filter Guide */}
        <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowGmailGuide((prev) => !prev);
            }}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              padding: '0.96rem 1.05rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.85rem',
              cursor: 'pointer',
              textAlign: 'left',
              fontFamily: 'var(--font-sans)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
              <div style={{ width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Filter size={19} style={{ color: 'var(--primary)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem' }}>
                <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text-primary)' }}>
                  Gmail Filter Guide
                </span>
                <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>
                  1-tap Indian bank alert filter & forwarding setup
                </span>
              </div>
            </div>
            {showGmailGuide ? (
              <ChevronUp size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            ) : (
              <ChevronDown size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            )}
          </button>

          {showGmailGuide && (
            <div
              style={{
                borderTop: '1px solid var(--fold-divider)',
                padding: '0.85rem 0.95rem 0.95rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
              }}
            >
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '1.1rem',
                  fontSize: '0.74rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                }}
              >
                <li>In Gmail Settings → Forwarding, add your Honeyly address above and confirm via the in-app notification.</li>
                <li>Create a Gmail filter using the query below and choose &ldquo;Forward it to&rdquo; your Honeyly address.</li>
              </ol>

              <div
                style={{
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '0.65rem 0.75rem',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.71rem',
                  color: 'var(--text-primary)',
                  lineHeight: 1.45,
                  wordBreak: 'break-word',
                }}
              >
                {GMAIL_FILTER_QUERY}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => void handleCopy('gmail-filter', GMAIL_FILTER_QUERY)}
                  className={copiedId === 'gmail-filter' ? 'fold-pill-navy' : 'fold-pill-slate'}
                  style={{ fontSize: '0.73rem', padding: '0.38rem 0.8rem' }}
                >
                  {copiedId === 'gmail-filter' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedId === 'gmail-filter' ? 'Filter Copied' : 'Copy Gmail Filter'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: NAVIGATION TO RULES & ACTIVITY SUBPAGES */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <h4 style={sectionHeadingStyle}>Rules & Logs</h4>
        <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
          <div
            role="button"
            tabIndex={0}
            className="settings-hover-row"
            onClick={() => {
              triggerHaptic('light');
              onNavigateView?.('rules');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerHaptic('light');
                onNavigateView?.('rules');
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.96rem 1.05rem',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
              <div style={{ width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Tag size={19} style={{ color: 'var(--primary)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0 }}>
                <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', color: 'var(--text-primary)', fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.28 }}>
                  Auto-Tagging Rules
                </span>
                <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)', lineHeight: 1.38 }}>
                  {rules.length === 0 ? 'No learned rules yet • Manage or learn from history' : `${rules.length} learned ${rules.length === 1 ? 'rule' : 'rules'} • Manage & backfill`}
                </span>
              </div>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          </div>

          <div
            role="button"
            tabIndex={0}
            className="settings-hover-row"
            onClick={() => {
              triggerHaptic('light');
              onNavigateView?.('activity');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerHaptic('light');
                onNavigateView?.('activity');
              }
            }}
            style={{
              borderTop: '1px solid var(--fold-divider)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.96rem 1.05rem',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
              <div style={{ width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Mail size={19} style={{ color: 'var(--primary)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0 }}>
                <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.96rem', color: 'var(--text-primary)', fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.28 }}>
                  Recent Email Activity
                </span>
                <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)', lineHeight: 1.38 }}>
                  {events.length === 0 ? 'No emails processed yet' : `${events.length} recent ${events.length === 1 ? 'email' : 'emails'} • View parse status`}
                </span>
              </div>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          </div>
        </div>
      </div>
        </>
      )}

      {/* SUBPAGE 2: AUTO-TAGGING RULES */}
      {activeView === 'rules' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h4 style={sectionHeadingStyle}>Auto-Tagging Rules ({rules.length})</h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => void handleLearnFromHistory()}
              disabled={isBackfilling}
              className="fold-pill-slate"
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem' }}
            >
              {isBackfilling ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              <span>Learn from History</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowAddRuleForm((prev) => !prev);
              }}
              className="fold-pill-navy"
              style={{ padding: '0.3rem 0.68rem', fontSize: '0.72rem' }}
            >
              <Plus size={12} />
              <span>Add Rule</span>
            </button>
          </div>
        </div>

        {showAddRuleForm && (
          <form
            onSubmit={handleCreateRule}
            className="fold-inner-card"
            style={{ padding: '0.85rem 0.95rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              New Merchant Rule
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Pattern (e.g. 9611@ybl)"
                value={newPattern}
                onChange={(e) => setNewPattern(e.target.value)}
                style={compactInputStyle}
                required
              />
              <input
                type="text"
                placeholder="Merchant name (e.g. Swiggy)"
                value={newMerchant}
                onChange={(e) => setNewMerchant(e.target.value)}
                style={compactInputStyle}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <select
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                style={compactInputStyle}
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
              <select
                value={newBucketId}
                onChange={(e) => setNewBucketId(e.target.value)}
                style={compactInputStyle}
              >
                <option value="">Default Space (Any)</option>
                {activeBuckets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.icon} {b.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Tags (comma-separated, e.g. coffee, office)"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              style={compactInputStyle}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.45rem', marginTop: '0.1rem' }}>
              <button
                type="button"
                onClick={() => setShowAddRuleForm(false)}
                className="fold-pill-slate"
                style={{ padding: '0.38rem 0.78rem', fontSize: '0.74rem' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingRule}
                className="fold-navy-btn fold-pill-navy"
                style={{ padding: '0.38rem 0.85rem', fontSize: '0.74rem' }}
              >
                {isSavingRule ? 'Saving...' : 'Save Rule'}
              </button>
            </div>
          </form>
        )}

        {rules.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              No custom merchant rules yet
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Tap &ldquo;Learn from History&rdquo; to auto-generate rules from your logged expenses, or add a rule manually. Edits to email alerts also learn automatically.
            </span>
          </div>
        ) : (
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            {rules.map((rule, idx) => {
              const isEditing = editingRuleId === rule.id;
              const matchedBucket = rule.default_bucket_id
                ? buckets.find((b) => b.id === rule.default_bucket_id)
                : undefined;

              return (
                <div
                  key={rule.id}
                  style={{
                    borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                    padding: '0.78rem 0.95rem',
                  }}
                >
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                        <input
                          type="text"
                          value={editPattern}
                          onChange={(e) => setEditPattern(e.target.value)}
                          placeholder="Pattern"
                          style={compactInputStyle}
                        />
                        <input
                          type="text"
                          value={editMerchant}
                          onChange={(e) => setEditMerchant(e.target.value)}
                          placeholder="Merchant name"
                          style={compactInputStyle}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                        <select
                          value={editCategoryName}
                          onChange={(e) => setEditCategoryName(e.target.value)}
                          style={compactInputStyle}
                        >
                          {activeCategories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.icon} {c.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editBucketId}
                          onChange={(e) => setEditBucketId(e.target.value)}
                          style={compactInputStyle}
                        >
                          <option value="">Default Space (Any)</option>
                          {activeBuckets.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.icon} {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={editTags}
                        onChange={(e) => setEditTags(e.target.value)}
                        placeholder="Tags (comma-separated)"
                        style={compactInputStyle}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                        <button
                          type="button"
                          onClick={() => setEditingRuleId(null)}
                          className="fold-pill-slate"
                          style={{ padding: '0.32rem 0.7rem', fontSize: '0.72rem' }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isSavingRule}
                          onClick={() => void handleSaveEditRule(rule.id)}
                          className="fold-navy-btn fold-pill-navy"
                          style={{ padding: '0.32rem 0.75rem', fontSize: '0.72rem' }}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.6rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.94rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {rule.normalized_merchant}
                          </span>
                          <span
                            style={{
                              fontFamily: 'var(--font-sans)',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              color: 'var(--text-muted)',
                              background: 'var(--bg-well)',
                              padding: '0.14rem 0.48rem',
                              borderRadius: '6px',
                            }}
                          >
                            {rule.pattern}
                          </span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                            ×{rule.hit_count}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span className="fold-tag-pill">{rule.category_name}</span>
                          {matchedBucket && (
                            <span className="fold-tag-pill">
                              {matchedBucket.icon} {matchedBucket.name}
                            </span>
                          )}
                          {(rule.default_tags || []).map((tag) => (
                            <span key={tag} className="fold-tag-pill">
                              <Tag size={10} />
                              <span>#{tag}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => startEditingRule(rule)}
                          aria-label={`Edit rule ${rule.pattern}`}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: '0.35rem',
                            color: 'var(--text-secondary)',
                            cursor: 'pointer',
                            borderRadius: '8px',
                          }}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteRule(rule)}
                          aria-label={`Delete rule ${rule.pattern}`}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: '0.35rem',
                            color: 'var(--coral)',
                            cursor: 'pointer',
                            borderRadius: '8px',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>
      )}

      {/* SUBPAGE 3: RECENT EMAIL ACTIVITY */}
      {activeView === 'activity' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <h4 style={sectionHeadingStyle}>Recent Email Activity</h4>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                void loadData(true);
              }}
              disabled={isRefreshing || isLoading}
              className="fold-tag-pill"
              style={{ cursor: 'pointer', padding: '0.24rem 0.55rem' }}
            >
              <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : undefined} />
              <span>Refresh</span>
            </button>
          </div>

        {events.length === 0 ? (
          <div className="fold-inner-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <span style={{ fontFamily: 'var(--font-title)', fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              No emails received yet
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Forwarded bank transaction alerts and Gmail confirmations will appear here with parse status.
            </span>
          </div>
        ) : (
          <div className="fold-inner-card" style={{ overflow: 'hidden' }}>
            {events.map((ev, idx) => {
              const statusMeta = STATUS_STYLE_MAP[ev.status] || STATUS_STYLE_MAP.skipped;
              const parsed = ev.parsed_json?.parsed;
              const autoTag = ev.parsed_json?.autoTag;
              const merchantLabel =
                autoTag?.merchantClean ||
                parsed?.merchantRaw ||
                ev.subject ||
                ev.sender ||
                'Email Event';
              const categoryLabel = autoTag?.categoryName || parsed?.categoryHint;
              const amountLabel =
                typeof parsed?.amount === 'number' && parsed.amount > 0
                  ? `${getCurrencySymbol(parsed.currency || 'INR')}${parsed.amount.toLocaleString('en-IN')}`
                  : null;
              const canInspect = Boolean(ev.transaction_id && onOpenTransaction);

              return (
                <div
                  key={ev.id}
                  onClick={canInspect ? () => {
                    triggerHaptic('light');
                    onOpenTransaction?.(ev.transaction_id!);
                  } : undefined}
                  className={canInspect ? 'settings-hover-row' : undefined}
                  style={{
                    borderTop: idx > 0 ? '1px solid var(--fold-divider)' : 'none',
                    padding: '0.78rem 0.95rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    cursor: canInspect ? 'pointer' : 'default',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
                      <span
                        style={{
                          fontFamily: 'var(--font-title)',
                          fontSize: '0.94rem',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {merchantLabel}
                      </span>
                      {amountLabel && (
                        <span
                          style={{
                            fontFamily: 'var(--font-title)',
                            fontSize: '0.94rem',
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            fontVariantNumeric: 'tabular-nums',
                            flexShrink: 0,
                          }}
                        >
                          {amountLabel}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span
                        className="fold-tag-pill"
                        style={{
                          background: statusMeta.bg,
                          color: statusMeta.color,
                          borderColor: statusMeta.border,
                          fontSize: '0.67rem',
                          padding: '0.12rem 0.45rem',
                        }}
                      >
                        {statusMeta.label}
                      </span>

                      {categoryLabel && (
                        <span className="fold-tag-pill" style={{ fontSize: '0.67rem', padding: '0.12rem 0.45rem' }}>
                          {categoryLabel}
                        </span>
                      )}

                      {parsed?.cardLast4 && (
                        <span className="fold-tag-pill" style={{ fontSize: '0.67rem', padding: '0.12rem 0.45rem' }}>
                          ••{parsed.cardLast4}
                        </span>
                      )}

                      {ev.parse_method && ev.parse_method !== 'none' && (
                        <span className="fold-tag-pill" style={{ fontSize: '0.66rem', padding: '0.12rem 0.42rem' }}>
                          {ev.parse_method}
                        </span>
                      )}

                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>
                        {formatEventTimestamp(ev.created_at)}
                      </span>
                    </div>

                    {ev.error_message && (ev.status === 'failed' || ev.status === 'skipped') && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.38 }}>
                        {ev.error_message}
                      </span>
                    )}
                  </div>

                  {canInspect && (
                    <ChevronRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>
      )}
    </div>
  );
};
