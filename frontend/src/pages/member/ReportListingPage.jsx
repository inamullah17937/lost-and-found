import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { listingsApi } from '../../api/listings';
import { utilityApi } from '../../api/utility';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { COPY } from '../../content/copy';
import { COLOR_SWATCHES, CONTROLLED_COLORS } from '../../utils/constants';
import { listingStep1Schema } from '../../utils/validators';
import { extractApiError, extractFieldErrors, minEventIsoDate, todayIsoDate } from '../../utils/formatters';
import { Button, Card, FileDropzone, Input, Select, Textarea } from '../../components/ui';

export default function ReportListingPage({ type }) {
  const isFound = type === 'found';
  useDocumentTitle(isFound ? 'Report Found Item' : 'Report Lost Item');

  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState([]);
  const [photoItems, setPhotoItems] = useState([]);
  const [privateClues, setPrivateClues] = useState(isFound ? [''] : []);
  const [exactLocationNote, setExactLocationNote] = useState('');
  const [clueError, setClueError] = useState('');
  const [serverError, setServerError] = useState('');
  const [uploadPct, setUploadPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    watch,
    setValue,
    trigger,
    getValues,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(listingStep1Schema),
    defaultValues: {
      title: '',
      category: '',
      description: '',
      brand: '',
      colors: [],
      distinguishingFeatures: '',
      eventDate: todayIsoDate(),
      city: '',
      area: '',
    },
  });

  const selectedColors = watch('colors') || [];

  useEffect(() => {
    utilityApi.getCategories().then(setCategories).catch(() => {});
  }, []);

  const toggleColor = (c) => {
    const curr = getValues('colors') || [];
    if (curr.includes(c)) {
      setValue('colors', curr.filter((x) => x !== c));
    } else if (curr.length < 3) {
      setValue('colors', [...curr, c]);
    } else {
      toast.info('Select up to 3 colours.');
    }
  };

  const handleNextStep = async () => {
    const ok = await trigger();
    if (ok) setStep(2);
  };

  const handleAddClue = () => {
    if (privateClues.length < 5) {
      setPrivateClues([...privateClues, '']);
    }
  };

  const handleRemoveClue = (idx) => {
    if (isFound && privateClues.length <= 1) return;
    setPrivateClues(privateClues.filter((_, i) => i !== idx));
  };

  const handleSubmitAll = async (e) => {
    e.preventDefault();
    setClueError('');
    setServerError('');

    const cleanedClues = privateClues.map((c) => c.trim()).filter(Boolean);
    if (isFound && cleanedClues.length < 1) {
      setClueError('Found item reports require at least one private verification clue.');
      return;
    }

    const v = getValues();
    const payload = {
      type,
      title: v.title,
      category: v.category,
      description: v.description,
      brand: v.brand || '',
      colors: v.colors || [],
      distinguishingFeatures: v.distinguishingFeatures || '',
      eventDate: v.eventDate,
      location: { city: v.city, area: v.area || '' },
      privateClues: cleanedClues,
      exactLocationNote: exactLocationNote.trim(),
      photoAlts: photoItems.map((p) => p.alt || ''),
    };

    setSubmitting(true);
    setUploadPct(0);
    try {
      const res = await listingsApi.create(
        payload,
        photoItems.map((p) => p.file),
        (evt) => {
          if (evt.total) setUploadPct(Math.round((evt.loaded / evt.total) * 100));
        }
      );
      if (res.duplicateWarning) {
        toast.warning('Note: you posted a listing with the same title and category within 24 hours.');
      }
      toast.success(
        res.listing?.status === 'pending_review'
          ? 'Report submitted and queued for moderation review.'
          : 'Report published! Checking for possible matches.'
      );
      navigate(`/my-listings/${res.listing.id}`);
    } catch (err) {
      setServerError(extractApiError(err));
      const fields = extractFieldErrors(err);
      Object.entries(fields).forEach(([k, msg]) => setError(k, { message: msg }));
    } finally {
      setSubmitting(false);
    }
  };

  const values = getValues();
  const categoryName = categories.find((c) => (c.id || c._id) === values.category)?.name || 'Selected';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">
          {isFound ? 'Report Found Item' : 'Report Lost Item'}
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          {isFound
            ? 'Share public details safely and set private verification clues so only the real owner can claim it.'
            : 'Describe what you lost without publishing sensitive numbers or exact home addresses.'}
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-3">
        <div
          className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            step === 1 ? 'bg-primary-600 text-white' : 'bg-success-100 text-success-700'
          }`}
        >
          <span>1. Basic Details</span>
        </div>
        <div className="h-0.5 flex-1 bg-neutral-200" />
        <div
          className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            step === 2 ? 'bg-primary-600 text-white' : 'bg-neutral-200 text-neutral-600'
          }`}
        >
          <span>2. Photos & Privacy</span>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        {serverError && (
          <div role="alert" className="mb-4 rounded-xl border border-danger-200 bg-danger-50 p-3.5 text-sm text-danger-800">
            {serverError}
          </div>
        )}

        {step === 1 ? (
          <div className="space-y-4">
            <Input
              label="Listing title"
              required
              placeholder={isFound ? 'e.g. Found black leather wallet near bus stop' : 'e.g. Lost silver MacBook Air in grey sleeve'}
              error={errors.title?.message}
              {...register('title')}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Category" required error={errors.category?.message} {...register('category')}>
                <option value="">Select a category</option>
                {categories.map((c) => (
                  <option key={c.id || c._id} value={c.id || c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>

              <Input
                label={isFound ? 'Approximate date found' : 'Approximate date lost'}
                type="date"
                required
                min={minEventIsoDate()}
                max={todayIsoDate()}
                error={errors.eventDate?.message}
                {...register('eventDate')}
              />
            </div>

            <Textarea
              label="Public-safe description"
              required
              rows={4}
              hint="20 to 2000 chars. Do NOT include serial numbers, ID numbers, or exact private clues here."
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Brand / Make (optional)" maxLength={50} error={errors.brand?.message} {...register('brand')} />
              <Input
                label="Distinguishing public features (optional)"
                maxLength={500}
                placeholder="e.g. slight corner wear, silver clasp"
                error={errors.distinguishingFeatures?.message}
                {...register('distinguishingFeatures')}
              />
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-neutral-700">
                Colours (optional, up to 3)
              </span>
              <div className="flex flex-wrap gap-2">
                {CONTROLLED_COLORS.map((c) => {
                  const active = selectedColors.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleColor(c)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                        active
                          ? 'border-primary-600 bg-primary-50 text-primary-800 ring-1 ring-primary-500'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-neutral-300"
                        style={{ background: COLOR_SWATCHES[c] || c }}
                      />
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="City" required placeholder="e.g. Hyderabad, Karachi" error={errors.city?.message} {...register('city')} />
              <Input label="Broad area / neighbourhood (optional)" placeholder="e.g. Latifabad, Clifton" error={errors.area?.message} {...register('area')} />
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={handleNextStep}>Continue to Photos & Privacy</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitAll} className="space-y-6">
            <FileDropzone
              items={photoItems}
              onChange={setPhotoItems}
              maxFiles={5}
              warning={isFound ? COPY.safety.foundPhotoWarning : undefined}
            />

            {/* Private Clues */}
            <div className="rounded-xl border border-primary-200 bg-primary-50/40 p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Lock className="h-4 w-4 text-primary-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">
                    Private Verification Clues {isFound ? '(Required)' : '(Optional)'}
                  </h2>
                  <p className="text-xs text-neutral-600">{COPY.safety.privateCluesExplain}</p>
                </div>
              </div>

              {privateClues.map((clue, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    aria-label={`Private clue ${idx + 1}`}
                    value={clue}
                    maxLength={200}
                    onChange={(e) => {
                      const next = [...privateClues];
                      next[idx] = e.target.value;
                      setPrivateClues(next);
                    }}
                    placeholder="e.g. Blue gym card inside, small sticker on bottom"
                  />
                  {(!isFound || privateClues.length > 1) && (
                    <button
                      type="button"
                      onClick={() => handleRemoveClue(idx)}
                      aria-label="Remove clue"
                      className="rounded-lg p-2 text-danger-600 hover:bg-danger-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}

              {clueError && (
                <p role="alert" className="text-xs font-medium text-danger-600">
                  {clueError}
                </p>
              )}

              {privateClues.length < 5 && (
                <Button type="button" size="sm" variant="secondary" onClick={handleAddClue}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {privateClues.length === 0 ? 'Add private clue' : 'Add another private clue'}
                </Button>
              )}
            </div>

            <Textarea
              label="Private exact location note (optional — never published)"
              rows={2}
              maxLength={300}
              value={exactLocationNote}
              onChange={(e) => setExactLocationNote(e.target.value)}
              placeholder="e.g. Picked up beside bench #3 opposite the pharmacy"
              hint="Visible only to you and staff moderators."
            />

            {/* Review summary */}
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-700 space-y-1">
              <p className="font-bold text-neutral-900">Review Summary</p>
              <p><strong>Type:</strong> {type.toUpperCase()} · <strong>Category:</strong> {categoryName}</p>
              <p><strong>Title:</strong> {values.title}</p>
              <p><strong>Location:</strong> {[values.city, values.area].filter(Boolean).join(', ')} · <strong>Date:</strong> {values.eventDate}</p>
              <p><strong>Photos:</strong> {photoItems.length} attached</p>
            </div>

            {submitting && uploadPct > 0 && uploadPct < 100 && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                  <div className="h-full bg-primary-600 transition-all" style={{ width: `${uploadPct}%` }} />
                </div>
                <p className="text-xs text-neutral-500">Uploading photos... {uploadPct}%</p>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setStep(1)} disabled={submitting}>
                Back to Details
              </Button>
              <Button type="submit" variant={isFound ? 'found' : 'lost'} loading={submitting}>
                {isFound ? 'Publish Found Report' : 'Publish Lost Report'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
