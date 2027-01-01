import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  QrCode,
  Send,
  ShoppingCart,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { padosiApi } from '../lib/api';
import {
  ITEM_HOST_STATUS_META,
  PLATFORM_STYLES,
  QUICK_ADD_STAPLES,
  STATUS_META,
} from '../lib/constants';
import {
  formatDistance,
  formatRupees,
  formatSplitReceipt,
  formatTimeAgo,
  formatTimeLeft,
} from '../lib/formatters';
import UpiQrCode from './UpiQrCode';

export default function PollRoomModal({
  poll,
  user,
  onClose,
  onPollUpdated,
  onRequireAuth,
}) {
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [joinDropNote, setJoinDropNote] = useState(user?.apartmentLabel || '');
  const [editingDropNote, setEditingDropNote] = useState(false);
  const [dropNoteInput, setDropNoteInput] = useState('');
  const [noteMessage, setNoteMessage] = useState('');

  const [editingPayment, setEditingPayment] = useState(false);
  const [upiIdInput, setUpiIdInput] = useState(poll.hostUpiId || '');
  const [upiNameInput, setUpiNameInput] = useState(poll.hostUpiName || poll.creatorName || '');
  const [qrImageInput, setQrImageInput] = useState(poll.hostQrImageUrl || '');

  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEffect(() => {
    if (user?.apartmentLabel && !joinDropNote) {
      setJoinDropNote(user.apartmentLabel);
    }
  }, [user?.apartmentLabel, joinDropNote]);

  useEffect(() => {
    setUpiIdInput(poll.hostUpiId || '');
    setUpiNameInput(poll.hostUpiName || poll.creatorName || '');
    setQrImageInput(poll.hostQrImageUrl || '');
  }, [poll.id, poll.hostUpiId, poll.hostUpiName, poll.hostQrImageUrl, poll.creatorName]);

  const platformStyle = PLATFORM_STYLES[poll.platform] || PLATFORM_STYLES.BLINKIT;
  const statusMeta = STATUS_META[poll.status] || STATUS_META.OPEN;
  const breakdown = poll.feeBreakdown;

  const isCreator = user && poll.creatorId === user.id;
  const myParticipant = user ? poll.participants.find((p) => p.userId === user.id) : null;
  const isJoinable = poll.status === 'OPEN' || poll.status === 'THRESHOLD_MET';

  const pendingHostItemsCount = poll.participants.reduce(
    (sum, p) =>
      sum + p.items.filter((i) => (i.hostStatus || 'REQUESTED') === 'REQUESTED').length,
    0
  );

  const runAction = async (key, fn) => {
    setBusyKey(key);
    setError('');
    try {
      const updated = await fn();
      if (updated) {
        onPollUpdated(updated);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  };

  const handleJoin = () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    runAction('join', () => padosiApi.joinPoll(poll.id, joinDropNote));
  };

  const handleLeave = () => {
    runAction('leave', () => padosiApi.leavePoll(poll.id));
  };

  const handleQuickAdd = (staple) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    runAction(`quick-${staple.itemName}`, () =>
      padosiApi.addCartItem(poll.id, {
        itemName: staple.itemName,
        quantity: 1,
        unitPrice: staple.unitPrice,
        notes: staple.notes || null,
      })
    );
  };

  const handleAddCustomItem = (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const priceNum = Number(unitPrice);
    if (!itemName.trim() || Number.isNaN(priceNum) || priceNum < 1) {
      setError('Enter an item name and a price of at least ₹1.');
      return;
    }
    runAction('add-custom', async () => {
      const res = await padosiApi.addCartItem(poll.id, {
        itemName: itemName.trim(),
        quantity: Number(quantity) || 1,
        unitPrice: priceNum,
        notes: itemNote.trim() || null,
      });
      setItemName('');
      setQuantity(1);
      setUnitPrice('');
      setItemNote('');
      return res;
    });
  };

  const handleStepQuantity = (item, delta) => {
    const nextQty = item.quantity + delta;
    if (nextQty <= 0) {
      runAction(`remove-${item.id}`, () => padosiApi.removeCartItem(poll.id, item.id));
    } else {
      runAction(`qty-${item.id}`, () =>
        padosiApi.updateCartItem(poll.id, item.id, {
          quantity: nextQty,
          notes: item.notes,
        })
      );
    }
  };

  const handleHostItemStatus = (itemId, hostStatus) => {
    runAction(`host-item-${itemId}`, () =>
      padosiApi.updateHostItemStatus(poll.id, itemId, hostStatus)
    );
  };

  const handleSaveDropNote = (e) => {
    e.preventDefault();
    runAction('drop-note', async () => {
      const res = await padosiApi.updateDropNote(poll.id, dropNoteInput);
      setEditingDropNote(false);
      return res;
    });
  };

  const handleQrUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 90000) {
      setError('Please pick a QR image under 90 KB, or just save your UPI ID to generate a QR automatically.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setQrImageInput(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSavePaymentDetails = (e) => {
    e.preventDefault();
    runAction('save-payment', async () => {
      const res = await padosiApi.updatePaymentDetails(poll.id, {
        hostUpiId: upiIdInput.trim() || null,
        hostUpiName: upiNameInput.trim() || null,
        hostQrImageUrl: qrImageInput.trim() || null,
      });
      setEditingPayment(false);
      return res;
    });
  };

  const handlePostNote = (e) => {
    e.preventDefault();
    if (!noteMessage.trim()) return;
    runAction('post-note', async () => {
      const res = await padosiApi.addNote(poll.id, noteMessage.trim());
      setNoteMessage('');
      return res;
    });
  };

  const handleCopyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(formatSplitReceipt(poll));
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2200);
    } catch {
      setError('Could not copy summary in this browser.');
    }
  };

  const handleCopyUpi = async () => {
    if (!poll.hostUpiId) return;
    try {
      await navigator.clipboard.writeText(poll.hostUpiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setError('Could not copy UPI ID.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/55 p-3 sm:p-5 backdrop-blur-xs">
      <div className="relative flex max-h-[93vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-amber-200 bg-[#FFFDF5] shadow-2xl">
        {/* Top header */}
        <div className="border-b border-amber-200/80 bg-white px-5 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${platformStyle.badgeBg}`}
                >
                  <span className={`h-2 w-2 rounded-full ${platformStyle.dot}`} />
                  {poll.platformDisplayName}
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.pill}`}>
                  {statusMeta.label}
                </span>
                {poll.distanceMeters != null && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                    <MapPin className="h-3.5 w-3.5 text-amber-600" />
                    {formatDistance(poll.distanceMeters)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  {formatTimeLeft(poll.expiresAt, poll.status)}
                </span>
              </div>

              <h2 className="mt-2 font-display text-2xl font-bold text-stone-900">{poll.title}</h2>
              <p className="mt-0.5 text-xs text-stone-600">
                Hosted by <span className="font-semibold text-stone-800">{poll.creatorName}</span> · Walk over to{' '}
                <span className="font-semibold text-stone-800">{poll.pickupSpot}</span> to collect your items
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-stone-400 transition hover:bg-amber-50 hover:text-stone-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Threshold Progress */}
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-bold text-stone-900">
                {formatRupees(breakdown.totalCartAmount)}{' '}
                <span className="font-normal text-stone-500">
                  of {formatRupees(breakdown.minOrderThreshold)} minimum goal
                </span>
              </span>
              {breakdown.thresholdReached ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <CheckCircle2 className="h-4 w-4 text-amber-600" />
                  Free delivery unlocked! Delivery &amp; small-basket fees waived.
                </span>
              ) : (
                <span className="text-xs font-bold text-amber-800">
                  Add {formatRupees(breakdown.amountRemainingToThreshold)} more to unlock free delivery
                </span>
              )}
            </div>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  breakdown.thresholdReached ? 'bg-amber-500' : 'bg-yellow-400'
                }`}
                style={{ width: `${Math.min(100, Math.max(4, breakdown.thresholdProgressPct))}%` }}
              />
            </div>
          </div>

          {error && (
            <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}
        </div>

        {/* Scrollable body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12 sm:p-7">
          {/* Left column: Request items for the host + Notes */}
          <div className="space-y-5 lg:col-span-7">
            {/* Personal Savings Banner */}
            {myParticipant && myParticipant.cartSubtotal > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-100/70 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-amber-300">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-stone-700">
                      Ordering alone would cost {formatRupees(myParticipant.soloFeeEstimate)} in fees
                    </p>
                    <p className="text-sm font-bold text-stone-950">
                      Your shared fee is {formatRupees(myParticipant.feeShare)} — you save{' '}
                      {formatRupees(myParticipant.estimatedSavings)}!
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-stone-600">Your total</p>
                  <p className="text-lg font-bold text-stone-950">{formatRupees(myParticipant.netTotal)}</p>
                </div>
              </div>
            )}

            {/* Join prompt if not yet in order */}
            {!myParticipant && isJoinable && (
              <div className="rounded-2xl border border-amber-300 bg-white p-4 shadow-xs">
                <h3 className="text-sm font-bold text-stone-900">Join this group order</h3>
                <p className="mt-1 text-xs text-stone-600">
                  Tell <strong className="text-stone-900">{poll.creatorName.split(' ')[0]}</strong> what items to add for you, pay via UPI, and collect from{' '}
                  <strong className="text-stone-900">{poll.pickupSpot}</strong>.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={joinDropNote}
                    onChange={(e) => setJoinDropNote(e.target.value)}
                    placeholder="Your room/flat note for host (e.g. Room 105)"
                    className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    disabled={busyKey === 'join'}
                    onClick={handleJoin}
                    className="rounded-xl bg-amber-400 px-5 py-2 text-sm font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60"
                  >
                    {user ? (busyKey === 'join' ? 'Joining...' : 'Join order') : 'Sign in to join'}
                  </button>
                </div>
              </div>
            )}

            {/* Your Requested Items & Quick Add */}
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-amber-700" />
                  <h3 className="text-sm font-bold text-stone-900">
                    {isCreator
                      ? 'Your items in this order'
                      : myParticipant
                      ? 'Products you asked the host to order'
                      : 'Add products to request from the host'}
                  </h3>
                </div>
                {myParticipant && isJoinable && !isCreator && (
                  <button
                    type="button"
                    disabled={busyKey === 'leave'}
                    onClick={handleLeave}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    Leave order
                  </button>
                )}
              </div>

              {myParticipant && isJoinable && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-600">
                  {editingDropNote ? (
                    <form onSubmit={handleSaveDropNote} className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={dropNoteInput}
                        onChange={(e) => setDropNoteInput(e.target.value)}
                        placeholder="Note for the host (e.g. Room 204 · Will pick up at 11)"
                        className="flex-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs outline-none focus:border-amber-500"
                      />
                      <button
                        type="submit"
                        disabled={busyKey === 'drop-note'}
                        className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-stone-950"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDropNote(false)}
                        className="text-xs text-stone-500"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <>
                      <span>
                        Note for host:{' '}
                        <strong className="text-stone-800">
                          {myParticipant.dropNote || myParticipant.apartmentLabel}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDropNoteInput(myParticipant.dropNote || myParticipant.apartmentLabel);
                          setEditingDropNote(true);
                        }}
                        className="font-bold text-amber-700 hover:underline"
                      >
                        Edit
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* My items list */}
              {myParticipant && myParticipant.items.length > 0 ? (
                <div className="mt-3 divide-y divide-stone-100">
                  {myParticipant.items.map((item) => {
                    const hostStatusMeta =
                      ITEM_HOST_STATUS_META[item.hostStatus || 'REQUESTED'] ||
                      ITEM_HOST_STATUS_META.REQUESTED;
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-stone-900">{item.itemName}</p>
                            {!isCreator && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${hostStatusMeta.pill}`}
                              >
                                {hostStatusMeta.label}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-500">
                            {formatRupees(item.unitPrice)} each
                            {item.notes ? ` · ${item.notes}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          {isJoinable ? (
                            <div className="flex items-center rounded-xl border border-amber-200 bg-amber-50/60">
                              <button
                                type="button"
                                disabled={Boolean(busyKey)}
                                onClick={() => handleStepQuantity(item, -1)}
                                className="p-1.5 text-stone-600 hover:text-stone-900"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[22px] text-center text-xs font-bold text-stone-900">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={Boolean(busyKey)}
                                onClick={() => handleStepQuantity(item, 1)}
                                className="p-1.5 text-stone-600 hover:text-stone-900"
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-stone-600">x{item.quantity}</span>
                          )}

                          <span className="min-w-[54px] text-right text-sm font-bold text-stone-900">
                            {formatRupees(item.lineTotal)}
                          </span>

                          {isJoinable && (
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() =>
                                runAction(`remove-${item.id}`, () => padosiApi.removeCartItem(poll.id, item.id))
                              }
                              className="rounded-lg p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-amber-50/50 px-3 py-2.5 text-xs text-stone-500">
                  {isJoinable
                    ? 'No products added yet. Tap an everyday item below or type the exact product you want the host to order.'
                    : 'No items in your basket for this order.'}
                </p>
              )}

              {/* Quick-add & custom form */}
              {isJoinable && (
                <>
                  <div className="mt-4 border-t border-stone-100 pt-4">
                    <p className="mb-2 text-xs font-semibold text-stone-700">Quick-add everyday items</p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_ADD_STAPLES.map((staple) => (
                        <button
                          key={staple.itemName}
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleQuickAdd(staple)}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/60 px-2.5 py-1 text-xs font-medium text-stone-900 transition hover:border-amber-400 hover:bg-amber-100 disabled:opacity-50"
                        >
                          <Plus className="h-3 w-3 text-amber-700" />
                          <span>{staple.itemName}</span>
                          <span className="text-stone-500">{formatRupees(staple.unitPrice)}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleAddCustomItem} className="mt-4 border-t border-stone-100 pt-4">
                    <p className="mb-2 text-xs font-semibold text-stone-700">
                      {isCreator ? 'Add another item' : 'Tell the host what product to add'}
                    </p>
                    <div className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        required
                        value={itemName}
                        onChange={(e) => setItemName(e.target.value)}
                        placeholder="Product name (e.g. Amul Gold Milk 1L)"
                        className="col-span-12 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500 sm:col-span-6"
                      />
                      <input
                        type="number"
                        min={1}
                        max={50}
                        required
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="Qty"
                        className="col-span-4 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500 sm:col-span-2"
                      />
                      <input
                        type="number"
                        min={1}
                        step="0.5"
                        required
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                        placeholder="Price ₹"
                        className="col-span-8 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500 sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={itemNote}
                        onChange={(e) => setItemNote(e.target.value)}
                        placeholder="Instructions for host (e.g. Blue pack, chilled)"
                        className="col-span-12 rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-amber-500 sm:col-span-8"
                      />
                      <button
                        type="submit"
                        disabled={Boolean(busyKey)}
                        className="col-span-12 rounded-xl bg-amber-400 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60 sm:col-span-4"
                      >
                        {busyKey === 'add-custom' ? 'Adding...' : isCreator ? 'Add item' : 'Request item'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>

            {/* Neighbour Notes / Coordination */}
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-amber-700" />
                <h3 className="text-sm font-bold text-stone-900">Chat inside this order</h3>
              </div>

              <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {poll.notes && poll.notes.length > 0 ? (
                  poll.notes.map((n) => (
                    <div key={n.id} className="rounded-xl bg-amber-50/60 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-stone-900">
                          {n.authorName}{' '}
                          <span className="font-normal text-stone-500">({n.apartmentLabel})</span>
                        </span>
                        <span className="text-[11px] text-stone-400">{formatTimeAgo(n.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 text-stone-700">{n.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-stone-500">
                    No messages yet. Ask the host about substitutions or pickup timing!
                  </p>
                )}
              </div>

              {myParticipant && poll.status !== 'CANCELLED' && poll.status !== 'EXPIRED' && (
                <form onSubmit={handlePostNote} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    maxLength={280}
                    value={noteMessage}
                    onChange={(e) => setNoteMessage(e.target.value)}
                    placeholder="Message the host or neighbours in this order..."
                    className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={busyKey === 'post-note' || !noteMessage.trim()}
                    className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-stone-800 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right column: Host actions + UPI/QR Payment + Fee split + Host Checklist */}
          <div className="space-y-5 lg:col-span-5">
            {/* Host Controls */}
            {isCreator && poll.status !== 'DELIVERED' && poll.status !== 'CANCELLED' && poll.status !== 'EXPIRED' && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-stone-900">Host controls</p>
                  {pendingHostItemsCount > 0 && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-stone-950">
                      {pendingHostItemsCount} item{pendingHostItemsCount === 1 ? '' : 's'} to add
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-stone-600">
                  Add neighbour requests to your {poll.platformDisplayName} cart below, then lock &amp; place the order.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {isJoinable && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => runAction('lock', () => padosiApi.updateStatus(poll.id, 'LOCKED'))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-stone-800"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Lock bag
                    </button>
                  )}

                  {poll.status === 'LOCKED' && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => runAction('unlock', () => padosiApi.updateStatus(poll.id, 'OPEN'))}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      Reopen bag
                    </button>
                  )}

                  {(isJoinable || poll.status === 'LOCKED') && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => runAction('ordered', () => padosiApi.updateStatus(poll.id, 'ORDERED'))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Mark order placed
                    </button>
                  )}

                  {poll.status === 'ORDERED' && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => runAction('delivered', () => padosiApi.updateStatus(poll.id, 'DELIVERED'))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300"
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                      Ready for pickup
                    </button>
                  )}

                  {(isJoinable || poll.status === 'LOCKED') && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => runAction('cancel', () => padosiApi.updateStatus(poll.id, 'CANCELLED'))}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Cancel order
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Host Payment Details (UPI ID + Scannable QR Code) */}
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-amber-700" />
                  <h3 className="text-sm font-bold text-stone-900">Pay Host (UPI / QR)</h3>
                </div>
                {isCreator && (
                  <button
                    type="button"
                    onClick={() => setEditingPayment((v) => !v)}
                    className="text-xs font-bold text-amber-700 hover:underline"
                  >
                    {editingPayment ? 'Cancel' : poll.hostUpiId || poll.hostQrImageUrl ? 'Edit UPI / QR' : 'Add UPI / QR'}
                  </button>
                )}
              </div>

              {editingPayment ? (
                <form onSubmit={handleSavePaymentDetails} className="mt-3 space-y-2.5">
                  <input
                    type="text"
                    value={upiIdInput}
                    onChange={(e) => setUpiIdInput(e.target.value)}
                    placeholder="UPI ID or UPI phone (e.g. 9845012345@ybl)"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                  <input
                    type="text"
                    value={upiNameInput}
                    onChange={(e) => setUpiNameInput(e.target.value)}
                    placeholder="Payee name"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-stone-800 hover:bg-amber-100">
                      <Upload className="h-3.5 w-3.5 text-amber-700" />
                      <span>{qrImageInput ? 'Replace QR image' : 'Upload QR image'}</span>
                      <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
                    </label>
                    {qrImageInput && (
                      <button
                        type="button"
                        onClick={() => setQrImageInput('')}
                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                      >
                        Remove uploaded QR
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={busyKey === 'save-payment'}
                    className="w-full rounded-xl bg-amber-400 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300"
                  >
                    {busyKey === 'save-payment' ? 'Saving...' : 'Save UPI / QR'}
                  </button>
                </form>
              ) : poll.hostUpiId || poll.hostQrImageUrl ? (
                <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                  <UpiQrCode
                    upiId={poll.hostUpiId}
                    upiName={poll.hostUpiName || poll.creatorName}
                    amount={myParticipant && !isCreator ? myParticipant.netTotal : 0}
                    customQrImageUrl={poll.hostQrImageUrl}
                    size={120}
                  />
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <div>
                      <p className="text-[11px] font-medium text-stone-500">Pay to</p>
                      <p className="text-xs font-bold text-stone-900">
                        {poll.hostUpiName || poll.creatorName}
                      </p>
                    </div>
                    {poll.hostUpiId && (
                      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                        <code className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-stone-900">
                          {poll.hostUpiId}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyUpi}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-amber-50"
                        >
                          {copiedUpi ? <Check className="h-3 w-3 text-amber-700" /> : <Copy className="h-3 w-3" />}
                          {copiedUpi ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}

                    {myParticipant && !isCreator && myParticipant.cartSubtotal > 0 && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() =>
                            runAction(`self-settle-${myParticipant.participantId}`, () =>
                              padosiApi.toggleSettlement(
                                poll.id,
                                myParticipant.participantId,
                                !myParticipant.settled
                              )
                            )
                          }
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                            myParticipant.settled
                              ? 'bg-amber-200 text-stone-950'
                              : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                          }`}
                        >
                          {myParticipant.settled
                            ? 'Marked as paid ✓'
                            : `I've paid ${formatRupees(myParticipant.netTotal)}`}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-stone-500">
                  {isCreator
                    ? 'Add your UPI ID or phone number so neighbours can scan and pay you directly.'
                    : 'Host has not added their UPI ID yet — ask them in chat above.'}
                </p>
              )}
            </div>

            {/* Fee Breakdown & Split Mode */}
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-stone-900">Fee breakdown</h3>
                <button
                  type="button"
                  onClick={handleCopyReceipt}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-amber-50"
                >
                  {copiedReceipt ? <Check className="h-3 w-3 text-amber-700" /> : <Copy className="h-3 w-3" />}
                  {copiedReceipt ? 'Copied!' : 'Copy split summary'}
                </button>
              </div>

              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Delivery fee</span>
                  <span className={breakdown.effectiveDeliveryFee === 0 ? 'font-bold text-amber-800' : 'font-semibold text-stone-900'}>
                    {breakdown.effectiveDeliveryFee === 0 ? 'FREE' : formatRupees(breakdown.effectiveDeliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Small basket fee</span>
                  <span className={breakdown.effectiveSmallCartFee === 0 ? 'font-bold text-amber-800' : 'font-semibold text-stone-900'}>
                    {breakdown.effectiveSmallCartFee === 0 ? 'WAIVED' : formatRupees(breakdown.effectiveSmallCartFee)}
                  </span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Store handling fee</span>
                  <span className="font-semibold text-stone-900">{formatRupees(breakdown.effectivePlatformFee)}</span>
                </div>
                <div className="flex justify-between border-t border-stone-100 pt-2 text-sm font-bold text-stone-900">
                  <span>Total shared fees</span>
                  <span>{formatRupees(breakdown.totalPoolFees)}</span>
                </div>
              </div>

              <div className="mt-3 rounded-xl bg-amber-50/60 p-2.5 text-xs text-stone-700">
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Fee sharing:{' '}
                    <strong className="text-stone-900">
                      {poll.feeSplitStrategy === 'PROPORTIONAL' ? 'By basket size' : 'Split equally'}
                    </strong>
                  </span>
                  {isCreator && isJoinable && (
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() =>
                        runAction('strategy', () =>
                          padosiApi.updateSplitStrategy(
                            poll.id,
                            poll.feeSplitStrategy === 'PROPORTIONAL' ? 'EQUAL' : 'PROPORTIONAL'
                          )
                        )
                      }
                      className="font-bold text-amber-700 hover:underline"
                    >
                      Switch
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Neighbours, Host Checklist & Settlement */}
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900">
                  {isCreator ? 'Host checklist & neighbours' : `Neighbours (${poll.participants.length})`}
                </h3>
                <span className="text-xs font-bold text-amber-800">
                  Saved: {formatRupees(breakdown.totalEstimatedSavings)}
                </span>
              </div>

              <div className="space-y-3">
                {poll.participants.map((p) => (
                  <div
                    key={p.participantId}
                    className="rounded-2xl border border-amber-200/70 bg-amber-50/35 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-stone-900">{p.fullName}</span>
                          {p.isCreator && (
                            <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              Host
                            </span>
                          )}
                          {p.settled && (
                            <span className="rounded-full bg-yellow-300 px-2 py-0.5 text-[10px] font-bold text-stone-950">
                              Paid
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500">{p.dropNote || p.apartmentLabel}</p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold text-stone-900">{formatRupees(p.netTotal)}</p>
                        <p className="text-[11px] text-stone-500">
                          Items {formatRupees(p.cartSubtotal)} + Fee {formatRupees(p.feeShare)}
                        </p>
                      </div>
                    </div>

                    {p.items.length > 0 && (
                      <ul className="mt-2 space-y-1.5 border-t border-amber-200/60 pt-2 text-xs text-stone-700">
                        {p.items.map((item) => {
                          const itemStatus = item.hostStatus || 'REQUESTED';
                          const statusBadge =
                            ITEM_HOST_STATUS_META[itemStatus] || ITEM_HOST_STATUS_META.REQUESTED;
                          return (
                            <li key={item.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-medium">
                                  {item.quantity}x {item.itemName}
                                  {item.notes ? (
                                    <span className="text-[11px] text-stone-500"> ({item.notes})</span>
                                  ) : null}
                                </span>
                                <span className="shrink-0 font-bold text-stone-900">
                                  {formatRupees(item.lineTotal)}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge.pill}`}
                                >
                                  {statusBadge.label}
                                </span>
                                {isCreator &&
                                  !p.isCreator &&
                                  poll.status !== 'DELIVERED' &&
                                  poll.status !== 'CANCELLED' &&
                                  poll.status !== 'EXPIRED' && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={Boolean(busyKey)}
                                        onClick={() =>
                                          handleHostItemStatus(
                                            item.id,
                                            itemStatus === 'ADDED_BY_HOST' ? 'REQUESTED' : 'ADDED_BY_HOST'
                                          )
                                        }
                                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                                          itemStatus === 'ADDED_BY_HOST'
                                            ? 'bg-stone-200 text-stone-800'
                                            : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                        }`}
                                      >
                                        {itemStatus === 'ADDED_BY_HOST' ? 'Undo' : 'Mark added'}
                                      </button>
                                      {itemStatus !== 'UNAVAILABLE' && (
                                        <button
                                          type="button"
                                          disabled={Boolean(busyKey)}
                                          onClick={() => handleHostItemStatus(item.id, 'UNAVAILABLE')}
                                          className="rounded-lg border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-50"
                                        >
                                          Out of stock
                                        </button>
                                      )}
                                    </div>
                                  )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      {p.estimatedSavings > 0 ? (
                        <span className="font-semibold text-amber-800">
                          Saves {formatRupees(p.estimatedSavings)}
                        </span>
                      ) : (
                        <span className="text-stone-400">No items requested yet</span>
                      )}

                      {isCreator &&
                        !p.isCreator &&
                        poll.status !== 'CANCELLED' &&
                        poll.status !== 'EXPIRED' && (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() =>
                              runAction(`settle-${p.participantId}`, () =>
                                padosiApi.toggleSettlement(poll.id, p.participantId, !p.settled)
                              )
                            }
                            className={`rounded-lg px-2.5 py-1 font-bold transition ${
                              p.settled
                                ? 'bg-stone-200 text-stone-800 hover:bg-stone-300'
                                : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                            }`}
                          >
                            {p.settled ? 'Mark unpaid' : 'Mark paid'}
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
