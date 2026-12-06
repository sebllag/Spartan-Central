import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Flag, MessageSquare, Plus, Search, Star } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { ConfirmModal, ReportModal, StatusText, WorkspaceShell } from '../components/Layout';
import { CLASS_STANDINGS, type Category, type ServiceListingDTO } from '../shared/types';

export function ServicesListPage() {
  const [services, setServices] = useState<ServiceListingDTO[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [paidFilter, setPaidFilter] = useState<'ALL' | 'PAID' | 'FREE'>('ALL');
  const [classStanding, setClassStanding] = useState('');
  const [major, setMajor] = useState('');
  const [availability, setAvailability] = useState('');

  const fetchServices = useCallback(async (overrideParams?: Record<string, string>) => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const values = overrideParams ?? {
        q,
        categoryId,
        minPrice,
        maxPrice,
        minRating,
        paidFilter,
        classStanding,
        major,
        availability,
      };
      Object.entries(values).forEach(([k, v]) => {
        if (v !== '' && v !== 'ALL') params.set(k, v);
      });
      if (values.paidFilter && values.paidFilter !== 'ALL') {
        params.set('paidFilter', values.paidFilter);
      }

      const data = await apiRequest<{ services: ServiceListingDTO[] }>(
        `/api/services?${params.toString()}`,
      );
      setServices(data.services);
    } catch (err) {
      setError((err as Error).message);
      setServices([]);
    } finally {
      setLoading(false);
    }
  }, [availability, categoryId, classStanding, major, maxPrice, minPrice, minRating, paidFilter, q]);

  useEffect(() => {
    (async () => {
      try {
        const catRes = await apiRequest<{ categories: Category[] }>('/api/categories');
        setCategories(catRes.categories);
      } catch {
        // handled cleanly
      }
      await fetchServices({});
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.length > 200) {
      setError('Search query must be 200 characters or fewer.');
      return;
    }
    const minP = minPrice !== '' ? Number(minPrice) : undefined;
    const maxP = maxPrice !== '' ? Number(maxPrice) : undefined;
    const minR = minRating !== '' ? Number(minRating) : undefined;
    if ((minP !== undefined && minP < 0) || (maxP !== undefined && maxP < 0)) {
      setError('Prices cannot be negative.');
      return;
    }
    if (minP !== undefined && maxP !== undefined && minP > maxP) {
      setError('Minimum price cannot be greater than maximum price.');
      return;
    }
    if (minR !== undefined && (minR < 1 || minR > 5)) {
      setError('Minimum rating must be between 1 and 5.');
      return;
    }
    void fetchServices();
  };

  const resetFilters = () => {
    setQ('');
    setCategoryId('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setPaidFilter('ALL');
    setClassStanding('');
    setMajor('');
    setAvailability('');
    void fetchServices({});
  };

  return (
    <WorkspaceShell
      title="SJSU Service Marketplace"
      subtitle="Browse paid and free student services offered across San José State."
      action={
        <Link
          to="/services/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Offer a Service</span>
        </Link>
      }
    >
      {/* Search & Filters */}
      <form onSubmit={handleSearch} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              aria-label="Search services by keyword"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search graduation photos, logo design, React, tutoring..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#0055A2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] whitespace-nowrap"
          >
            Search Services
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600">Category</label>
            <select
              id="filter-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-paid" className="block text-xs font-medium text-slate-600">Pricing</label>
            <select
              id="filter-paid"
              value={paidFilter}
              onChange={(e) => setPaidFilter(e.target.value as 'ALL' | 'PAID' | 'FREE')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="ALL">Paid &amp; Free</option>
              <option value="PAID">Paid Only</option>
              <option value="FREE">Free Only</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-min-price" className="block text-xs font-medium text-slate-600">Min Price ($)</label>
            <input
              id="filter-min-price"
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="0"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="filter-max-price" className="block text-xs font-medium text-slate-600">Max Price ($)</label>
            <input
              id="filter-max-price"
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="500"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="filter-rating" className="block text-xs font-medium text-slate-600">Min Rating (1–5)</label>
            <input
              id="filter-rating"
              type="number"
              step="0.5"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              placeholder="4"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="filter-standing" className="block text-xs font-medium text-slate-600">Class Standing</label>
            <select
              id="filter-standing"
              value={classStanding}
              onChange={(e) => setClassStanding(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="">Any Standing</option>
              {CLASS_STANDINGS.map((cs) => (
                <option key={cs} value={cs}>{cs}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-major" className="block text-xs font-medium text-slate-600">Major</label>
            <input
              id="filter-major"
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="e.g. Design"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="filter-availability" className="block text-xs font-medium text-slate-600">Availability</label>
            <input
              id="filter-availability"
              type="text"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="e.g. Weekends"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
        </div>
      </form>

      {error && (
        <div role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Results */}
      <div className="mt-6">
        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">Searching Spartan Central services...</p>
        ) : services.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <h2 className="font-display text-lg font-bold text-slate-900">No matching services found</h2>
            <p className="mt-1 text-sm text-slate-600">
              No active student services match your current search or filter criteria. Try widening your price range or clearing filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Show All Services
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                {s.imageUrl ? (
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={s.imageUrl}
                      alt={s.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-28 bg-slate-100 border-b border-slate-200 px-5 flex items-end pb-4">
                    <span className="font-mono text-xs font-semibold text-[#0055A2]">{s.categoryName}</span>
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{s.categoryName}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {s.isFree ? 'FREE' : `$${s.price}${s.pricingType === 'HOURLY' ? '/hr' : ''}`}
                    </span>
                  </div>

                  <Link
                    to={`/services/${s.id}`}
                    className="mt-2 font-display text-base font-bold text-slate-900 hover:text-[#0055A2]"
                  >
                    {s.title}
                  </Link>
                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">{s.description}</p>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-900">{s.ownerName}</span>
                      <span className="mx-1.5">·</span>
                      <span>{s.ownerClassStanding}</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono tabular-nums">
                      <Star className="h-3.5 w-3.5 text-[#E5A823] fill-[#E5A823]" />
                      <span>{s.ownerRating ? s.ownerRating.toFixed(1) : 'New'}</span>
                    </div>
                  </div>

                  <div className="mt-2 text-xs text-slate-500">
                    Availability: {s.availability}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NewServicePage() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    categoryId: 'cat-photo',
    isFree: false,
    price: '100',
    pricingType: 'FIXED',
    estimatedDuration: '3 days',
    deliverables: '',
    availability: 'Weekdays & Weekends',
    skills: '',
    status: 'ACTIVE',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/api/categories')
      .then((res) => {
        setCategories(res.categories);
        if (res.categories[0]) {
          setForm((prev) => ({ ...prev, categoryId: res.categories[0].id }));
        }
      })
      .catch(() => undefined);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ service: ServiceListingDTO }>('/api/services', {
        method: 'POST',
        body: {
          title: form.title,
          description: form.description,
          categoryId: form.categoryId,
          isFree: form.isFree,
          price: form.isFree ? 0 : Number(form.price),
          pricingType: form.pricingType,
          estimatedDuration: form.estimatedDuration,
          deliverables: form.deliverables,
          availability: form.availability,
          skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
          status: form.status,
        },
      });
      navigate(`/services/${res.service.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell title="Offer a Student Service" subtitle="Create a paid or free listing for verified SJSU peers.">
      <form onSubmit={handleSubmit} className="max-w-2xl rounded-xl border border-slate-200 bg-white p-7 space-y-5">
        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="srv-title" className="block text-sm font-medium text-slate-700">Service Title</label>
          <input
            id="srv-title"
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Graduation Photography Package"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="srv-category" className="block text-sm font-medium text-slate-700">Category</label>
            <select
              id="srv-category"
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="srv-status" className="block text-sm font-medium text-slate-700">Listing Status</label>
            <select
              id="srv-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ACTIVE">Active (Visible in search)</option>
              <option value="DRAFT">Draft</option>
              <option value="PAUSED">Paused</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="srv-desc" className="block text-sm font-medium text-slate-700">Description</label>
          <textarea
            id="srv-desc"
            rows={4}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe what you deliver, your campus experience, and how sessions work..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4 items-end">
          <div className="flex items-center gap-2 py-2">
            <input
              id="srv-free"
              type="checkbox"
              checked={form.isFree}
              onChange={(e) => setForm({ ...form, isFree: e.target.checked, price: e.target.checked ? '0' : '100' })}
              className="h-4 w-4 rounded border-slate-300 text-[#0055A2]"
            />
            <label htmlFor="srv-free" className="text-sm font-medium text-slate-700">Free student service</label>
          </div>
          <div>
            <label htmlFor="srv-price" className="block text-sm font-medium text-slate-700">Price (USD)</label>
            <input
              id="srv-price"
              type="number"
              min="0"
              disabled={form.isFree}
              value={form.isFree ? '0' : form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="srv-ptype" className="block text-sm font-medium text-slate-700">Pricing Type</label>
            <select
              id="srv-ptype"
              value={form.pricingType}
              onChange={(e) => setForm({ ...form, pricingType: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="FIXED">Fixed Price</option>
              <option value="HOURLY">Hourly Rate</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="srv-duration" className="block text-sm font-medium text-slate-700">Estimated Completion Time</label>
            <input
              id="srv-duration"
              type="text"
              required
              value={form.estimatedDuration}
              onChange={(e) => setForm({ ...form, estimatedDuration: e.target.value })}
              placeholder="2 hours / 3 days"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="srv-avail" className="block text-sm font-medium text-slate-700">Availability</label>
            <input
              id="srv-avail"
              type="text"
              required
              value={form.availability}
              onChange={(e) => setForm({ ...form, availability: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="srv-deliv" className="block text-sm font-medium text-slate-700">Deliverables</label>
          <input
            id="srv-deliv"
            type="text"
            required
            value={form.deliverables}
            onChange={(e) => setForm({ ...form, deliverables: e.target.value })}
            placeholder="e.g., 50 edited photos and an online gallery"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="srv-skills" className="block text-sm font-medium text-slate-700">Skills (comma separated)</label>
          <input
            id="srv-skills"
            type="text"
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
            placeholder="Lightroom, Portrait Photography, Color Grading"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0055A2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A] disabled:opacity-50"
          >
            {submitting ? 'Publishing...' : 'Publish Service Listing'}
          </button>
          <Link to="/services" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700">
            Cancel
          </Link>
        </div>
      </form>
    </WorkspaceShell>
  );
}

export function ServiceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [service, setService] = useState<ServiceListingDTO | null>(null);
  const [portfolio, setPortfolio] = useState<Array<{ id: string; title: string; description: string; fileUrl: string | null }>>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; rating: number; comment: string; reviewerName: string; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [hireNotes, setHireNotes] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await apiRequest<{
        service: ServiceListingDTO;
        portfolio: typeof portfolio;
        reviews: typeof reviews;
      }>(`/api/services/${encodeURIComponent(id)}`);
      setService(data.service);
      setPortfolio(data.portfolio);
      setReviews(data.reviews);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleContact = async () => {
    if (!service) return;
    const res = await apiRequest<{ conversationId: string }>('/api/conversations', {
      method: 'POST',
      body: {
        recipientId: service.ownerId,
        title: `Inquiry: ${service.title}`,
        type: 'DIRECT',
      },
    });
    navigate(`/messages?c=${res.conversationId}`);
  };

  const handleHire = async () => {
    if (!service) return;
    setError('');
    try {
      const res = await apiRequest<{ projectId: string }>(`/api/services/${service.id}/hire`, {
        method: 'POST',
        body: { notes: hireNotes },
      });
      navigate(`/projects/${res.projectId}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const updateStatus = async (status: string) => {
    if (!service) return;
    await apiRequest(`/api/services/${service.id}`, {
      method: 'PATCH',
      body: { status },
    });
    setSuccess(`Service listing marked ${status}.`);
    await load();
  };

  const deleteListing = async () => {
    if (!service) return;
    await apiRequest(`/api/services/${service.id}`, { method: 'DELETE' });
    navigate('/services');
  };

  if (loading) {
    return (
      <WorkspaceShell title="Service Details">
        <p className="py-12 text-center text-sm text-slate-500">Loading service details...</p>
      </WorkspaceShell>
    );
  }

  if (!service) {
    return (
      <WorkspaceShell title="Service Unavailable">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-rose-700">{error || 'Service listing not found.'}</p>
          <Link to="/services" className="mt-4 inline-block text-sm font-semibold text-[#0055A2] hover:underline">
            Back to Services
          </Link>
        </div>
      </WorkspaceShell>
    );
  }

  const isOwner = user?.id === service.ownerId;

  return (
    <WorkspaceShell
      title={service.title}
      subtitle={`${service.categoryName} · Offered by ${service.ownerName}`}
      action={
        !isOwner && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Report Listing</span>
          </button>
        )
      }
    >
      {error && <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {service.imageUrl && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white aspect-[16/9]">
              <img
                src={service.imageUrl}
                alt={service.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">Service Overview</h2>
              <StatusText status={service.status} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{service.description}</p>
            <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-sm">
              <div>
                <p className="text-xs text-slate-500">Deliverables</p>
                <p className="mt-1 font-medium text-slate-900">{service.deliverables}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Estimated Time</p>
                <p className="mt-1 font-medium text-slate-900">{service.estimatedDuration}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Availability</p>
                <p className="mt-1 font-medium text-slate-900">{service.availability}</p>
              </div>
            </div>
            {service.skills.length > 0 && (
              <p className="pt-2 text-xs text-slate-500">
                Skills: <span className="text-slate-800">{service.skills.join(' · ')}</span>
              </p>
            )}
          </div>

          {portfolio.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Freelancer Portfolio Examples</h2>
              <div className="mt-4 grid sm:grid-cols-2 gap-4">
                {portfolio.map((p) => (
                  <div key={p.id} className="rounded-lg border border-slate-200 p-4">
                    <p className="font-semibold text-sm text-slate-900">{p.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Peer Reviews</h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No reviews for this student yet.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {reviews.map((r) => (
                  <div key={r.id} className="py-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{r.reviewerName}</span>
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">{r.rating} / 5</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Sidebar */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <p className="text-xs text-slate-500">Listing Price</p>
            <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {service.isFree ? 'Free' : `$${service.price}`}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {service.isFree ? 'No payment required' : `${service.pricingType} rate · Simulated payment`}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 text-sm">
            <Link to={`/profile/${service.ownerUsername}`} className="font-semibold text-[#0055A2] hover:underline">
              {service.ownerName}
            </Link>
            <p className="text-xs text-slate-600 mt-0.5">
              {service.ownerMajor} · {service.ownerClassStanding}
            </p>
          </div>

          {isOwner ? (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">Owner Controls</p>
              <div className="flex flex-wrap gap-2">
                {service.status !== 'ACTIVE' && (
                  <button type="button" onClick={() => updateStatus('ACTIVE')} className="rounded-lg bg-[#0055A2] px-3 py-1.5 text-xs font-semibold text-white">
                    Activate
                  </button>
                )}
                {service.status === 'ACTIVE' && (
                  <button type="button" onClick={() => updateStatus('PAUSED')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700">
                    Pause Listing
                  </button>
                )}
                <button type="button" onClick={() => updateStatus('ARCHIVED')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700">
                  Archive
                </button>
                <button type="button" onClick={() => setDeleteConfirm(true)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50">
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="hire-notes" className="block text-xs font-medium text-slate-700">
                  Project brief (optional)
                </label>
                <textarea
                  id="hire-notes"
                  rows={2}
                  value={hireNotes}
                  onChange={(e) => setHireNotes(e.target.value)}
                  placeholder="Share preferred date, location, or club details..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleHire}
                className="w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A]"
              >
                Book Service &amp; Start Project
              </button>
              <button
                type="button"
                onClick={handleContact}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Message Freelancer</span>
              </button>
            </div>
          )}
        </aside>
      </div>

      <ReportModal
        open={reportOpen}
        contentType="SERVICE_LISTING"
        contentId={service.id}
        onClose={() => setReportOpen(false)}
        onSubmitted={() => setSuccess('Report submitted to Spartan Central moderators.')}
      />

      <ConfirmModal
        open={deleteConfirm}
        title="Delete Service Listing"
        message="Are you sure you want to permanently delete this service listing?"
        confirmLabel="Delete Listing"
        onConfirm={deleteListing}
        onCancel={() => setDeleteConfirm(false)}
      />
    </WorkspaceShell>
  );
}
