import { ArrowLeft, Check, ImagePlus, LogIn, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  departments,
  fetchCatalogProducts,
  getPrimaryImage,
  getProductImages,
  getProducts,
  money,
  Product,
  saveProducts,
} from "@/lib/catalog";
import { getSupabaseAccessToken, getSupabaseClientAsync } from "@/lib/supabase";

type AdminOrder = {
  id: number;
  customerName: string;
  phone: string;
  address: string;
  items: string;
  total: number;
  status: string;
  createdAt: string;
};

type FormState = {
  name: string;
  brand: string;
  category: Product["category"];
  price: string;
  description: string;
  imageUrl: string;
  images: string[];
  sizes: string[];
  isNew: boolean;
  isDrop: boolean;
  isBestseller: boolean;
};

const emptyForm: FormState = {
  name: "",
  brand: "Alpha Studio",
  category: "Shirts",
  price: "",
  description: "",
  imageUrl: "",
  images: [],
  sizes: ["S", "M", "L", "XL", "XXL"],
  isNew: true,
  isDrop: false,
  isBestseller: false,
};

const sizePools: Record<string, string[]> = {
  clothes: ["S", "M", "L", "XL", "XXL"],
  shoes: ["41", "42", "43", "44", "45"],
  belts: ["30", "32", "34", "36", "38"],
  perfumes: ["50ml", "100ml", "150ml"],
  watches: ["38mm", "40mm", "42mm", "44mm", "Free Size"],
};

function readImage(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) {
    window.alert(`"${file.name}" is not an image file.`);
    return Promise.resolve(null);
  }
  if (file.size > 5 * 1024 * 1024) {
    window.alert(`Please keep "${file.name}" under 5 MB.`);
    return Promise.resolve(null);
  }
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 900 / image.width);
        canvas.width = image.width * scale;
        canvas.height = image.height * scale;
        canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      image.onerror = () => resolve(null);
      image.src = String(reader.result);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function adminFetch(input: string, init: RequestInit = {}) {
  const token = await getSupabaseAccessToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers, credentials: "include" });
}

export default function Admin() {
  const [authChecked, setAuthChecked] = useState(false);
  const [adminId, setAdminId] = useState("");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [products, setProducts] = useState<Product[]>(getProducts);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [customSize, setCustomSize] = useState("");
  const [inventoryFilter, setInventoryFilter] = useState("All");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const show = useCallback((text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 3500);
  }, []);

  const verifyAdminSession = useCallback(async () => {
    try {
      const response = await adminFetch("/api/admin/me");
      if (!response.ok) {
        setAdminId("");
        return false;
      }
      const data = await response.json();
      if (data.authenticated) {
        setAdminId(data.id || "Admin");
        return true;
      }
      setAdminId("");
      return false;
    } catch {
      setAdminId("");
      return false;
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    try {
      const response = await adminFetch("/api/admin/orders");
      if (!response.ok) return;
      const data = await response.json();
      setOrders(data.orders || []);
    } catch {
      // Keep existing orders on transient network errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      const supabase = await getSupabaseClientAsync();
      if (!active) return;

      await verifyAdminSession();
      if (active) setAuthChecked(true);

      if (supabase) {
        const { data } = supabase.auth.onAuthStateChange(() => {
          verifyAdminSession();
        });
        unsubscribe = () => data.subscription.unsubscribe();
      }
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [verifyAdminSession]);

  useEffect(() => {
    if (!adminId) return;
    refreshOrders();
    fetchCatalogProducts().then(setProducts);
  }, [adminId, refreshOrders]);

  const resetForm = () => {
    setForm(emptyForm);
    setCustomSize("");
    setEditingId(null);
  };

  const beginEdit = (product: Product) => {
    const productImages = getProductImages(product);
    setEditingId(product.id);
    setForm({
      name: product.name,
      brand: product.brand,
      category: product.category,
      price: String(product.price),
      description: product.description,
      imageUrl: "",
      images: productImages,
      sizes: product.sizes,
      isNew: Boolean(product.isNew),
      isDrop: Boolean(product.isDrop),
      isBestseller: Boolean(product.isBestseller),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitLogin = async (event: FormEvent) => {
    event.preventDefault();
    setLoginError("");
    setLoggingIn(true);

    try {
      const email = loginId.trim();
      const supabase = await getSupabaseClientAsync();
      if (!supabase) {
        setLoginError(
          "Supabase is not configured yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to .env."
        );
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.session) {
        setLoginError(error?.message || "Invalid email or password.");
        return;
      }

      const meRes = await fetch("/api/admin/me", {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
        credentials: "include",
      });
      if (!meRes.ok) {
        setLoginError(`Admin API error (${meRes.status}). Check Vercel server logs & env vars.`);
        return;
      }
      const meData = await meRes.json().catch(() => null);
      if (!meData) {
        setLoginError("Admin API returned an invalid response. Check Vercel /api routing.");
        return;
      }

      if (!meData.authenticated) {
        await supabase.auth.signOut();
        setLoginError("This Supabase user does not have admin access.");
        return;
      }

      setAdminId(meData.id || email);
      setPassword("");
    } catch (err) {
      setLoginError(
        err instanceof Error && err.message
          ? `Auth error: ${err.message}`
          : "Could not reach Supabase Auth. Please try again."
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const logout = async () => {
    const supabase = await getSupabaseClientAsync();
    if (supabase) {
      await supabase.auth.signOut();
    }
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    setAdminId("");
    setOrders([]);
  };

  const setCategory = (category: Product["category"]) => {
    const pool =
      category === "Shoes"
        ? sizePools.shoes
        : category === "Belts"
          ? sizePools.belts
          : category === "Perfumes"
            ? sizePools.perfumes
            : category === "Watches"
              ? sizePools.watches
              : sizePools.clothes;
    setForm(current => ({ ...current, category, sizes: pool }));
  };

  const toggleSize = (size: string) =>
    setForm(current => ({
      ...current,
      sizes: current.sizes.includes(size)
        ? current.sizes.filter(item => item !== size)
        : [...current.sizes, size],
    }));

  const applyPreset = (preset: keyof typeof sizePools) =>
    setForm(current => ({ ...current, sizes: sizePools[preset] }));

  const addCustomSize = () => {
    const size = customSize.trim();
    if (size && !form.sizes.includes(size)) {
      setForm(current => ({ ...current, sizes: [...current.sizes, size] }));
    }
    setCustomSize("");
  };

  const syncProductToBackend = async (
    product: Product,
    isUpdate: boolean
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await adminFetch(
        isUpdate
          ? `/api/admin/products/${encodeURIComponent(product.id)}`
          : "/api/admin/products",
        {
          method: isUpdate ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(product),
        }
      );
      if (res.ok) return { ok: true };
      const data = await res.json().catch(() => ({}));
      return {
        ok: false,
        error:
          typeof data?.error === "string"
            ? data.error
            : `HTTP ${res.status}`,
      };
    } catch {
      return { ok: false, error: "Network error" };
    }
  };

  const syncAllLocalToSupabase = async () => {
    const localItems = getProducts();
    if (localItems.length === 0) return show("No local articles to sync.");
    let syncedCount = 0;
    let lastError = "";
    for (const item of localItems) {
      const result = await syncProductToBackend(item, false);
      if (result.ok) {
        syncedCount += 1;
      } else if (result.error) {
        lastError = result.error;
      }
    }
    if (syncedCount > 0) {
      const fresh = await fetchCatalogProducts();
      setProducts(fresh);
      show(`Synced ${syncedCount} article(s) to Supabase.`);
    } else {
      show(`Sync failed: ${lastError || "Check Supabase schema & keys."}`);
    }
  };

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;
    const processed = await Promise.all(Array.from(fileList).map(readImage));
    const valid = processed.filter((item): item is string => Boolean(item));
    if (valid.length > 0) {
      setForm(current => ({
        ...current,
        images: Array.from(new Set([...current.images, ...valid])),
      }));
    }
    event.target.value = "";
  };

  const addImageUrl = () => {
    const url = form.imageUrl.trim();
    if (!url) return;
    setForm(current => ({
      ...current,
      images: Array.from(new Set([...current.images, url])),
      imageUrl: "",
    }));
  };

  const setCoverImage = (index: number) => {
    setForm(current => {
      if (index <= 0 || index >= current.images.length) return current;
      const target = current.images[index];
      const next = [target, ...current.images.filter((_, i) => i !== index)];
      return { ...current, images: next };
    });
  };

  const removeFormImage = (index: number) => {
    setForm(current => ({
      ...current,
      images: current.images.filter((_, i) => i !== index),
    }));
  };

  const saveListing = async (event: FormEvent) => {
    event.preventDefault();
    if (
      !form.name ||
      !form.brand ||
      !form.price ||
      !form.description ||
      !form.sizes.length
    ) {
      return show("Complete the listing and select at least one size.");
    }
    const pendingUrl = form.imageUrl.trim();
    const finalImages = Array.from(
      new Set([...form.images, ...(pendingUrl ? [pendingUrl] : [])])
    );
    const existing = editingId
      ? products.find(product => product.id === editingId)
      : undefined;
    const product: Product = {
      id:
        editingId ||
        `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      price: Number(form.price),
      description: form.description.trim(),
      sizes: form.sizes,
      colors: existing?.colors || ["Studio Edition"],
      available: existing?.available ?? true,
      soldOut: existing?.soldOut ?? false,
      isNew: form.isNew,
      isDrop: form.isDrop,
      isBestseller: form.isBestseller,
      tone: existing?.tone || "linear-gradient(145deg,#c9b9aa,#54483f)",
      image: finalImages[0] || undefined,
      images: finalImages,
    };
    const wasEditing = Boolean(editingId);
    const next = wasEditing
      ? products.map(item => (item.id === editingId ? product : item))
      : [product, ...products];

    setProducts(next);
    saveProducts(next);
    resetForm();

    const synced = await syncProductToBackend(product, wasEditing);
    show(
      wasEditing
        ? `Updated “${product.name}”${synced.ok ? " in Supabase." : ` (saved locally only: ${synced.error})`}`
        : `Published “${product.name}”${synced.ok ? " to Supabase." : ` (saved locally only: ${synced.error})`}`
    );
  };

  const remove = async (id: string) => {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      window.setTimeout(
        () => setPendingDelete(current => (current === id ? null : current)),
        3500
      );
      return;
    }
    const next = products.filter(product => product.id !== id);
    setProducts(next);
    saveProducts(next);
    setPendingDelete(null);

    try {
      await adminFetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      // Local removal already applied
    }
    show("Listing removed from the storefront.");
  };

  const toggleSoldOut = async (id: string) => {
    let updatedProduct: Product | undefined;
    const next = products.map(product => {
      if (product.id !== id) return product;
      updatedProduct = {
        ...product,
        soldOut: !product.soldOut,
        available: product.soldOut ? true : false,
        isNew: product.soldOut ? product.isNew : false,
      };
      return updatedProduct;
    });
    setProducts(next);
    saveProducts(next);
    if (updatedProduct) {
      await syncProductToBackend(updatedProduct, true);
    }
  };

  const changeOrderStatus = async (orderId: number, status: string) => {
    try {
      const res = await adminFetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        show("Could not update order status.");
        return;
      }
      setOrders(current =>
        current.map(order =>
          order.id === orderId ? { ...order, status } : order
        )
      );
      show(`Order #${orderId} marked ${status}.`);
    } catch {
      show("Could not update order status.");
    }
  };

  const visibleProducts = useMemo(
    () =>
      inventoryFilter === "All"
        ? products
        : products.filter(product => product.category === inventoryFilter),
    [products, inventoryFilter]
  );

  if (!authChecked) {
    return (
      <div className="admin-page">
        <p>Checking studio access…</p>
      </div>
    );
  }

  if (!adminId) {
    return (
      <div className="admin-page">
        <Link href="/" className="back-link">
          ← Back to storefront
        </Link>
        <div className="admin-login">
          <span className="admin-badge">AS / PRIVATE AREA</span>
          <h1>
            Studio
            <br />
            <em>access.</em>
          </h1>
          <p>
            Customers can shop without an account. Sign in with your Supabase
            admin email and password to manage the live edit and customer orders.
          </p>
          <form onSubmit={submitLogin} className="admin-login-form">
            <input
              type="email"
              autoComplete="email"
              placeholder="Admin email"
              value={loginId}
              onChange={e => setLoginId(e.target.value)}
              required
            />
            <input
              autoComplete="current-password"
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
            {loginError && <span className="login-error">{loginError}</span>}
            <button
              className="button button-dark"
              type="submit"
              disabled={loggingIn}
            >
              <LogIn size={16} />{" "}
              {loggingIn ? "Signing in…" : "Sign in to admin"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <Link href="/" className="wordmark">
          <span>ALPHA</span>
          <small>
            STUDIO <i>ADMIN</i>
          </small>
        </Link>
        <div>
          <span>{adminId}</span>
          <button onClick={logout}>Sign out</button>
        </div>
      </header>
      <main>
        <section className="admin-hero">
          <div>
            <span className="admin-badge">
              <span /> Authenticated Supabase session
            </span>
            <h1>
              Alpha Studio —<br />
              <em>Admin Console.</em>
            </h1>
            <p>
              Publish new articles, control live availability, manage size tags,
              and review every online order.
            </p>
          </div>
          <Link href="/" className="button button-light">
            <ArrowLeft size={15} /> View storefront
          </Link>
        </section>
        <div className="admin-layout">
          <section className="admin-panel">
            <p className="eyebrow">
              {editingId ? "Edit published article" : "New listing"}
            </p>
            <h2>{editingId ? "Update article" : "Add article to store"}</h2>
            <p className="admin-note">
              New listings are pushed to the top of the storefront and can be
              featured in editorial sections.
            </p>
            <form onSubmit={saveListing} className="admin-form">
              <div>
                Article images * ({form.images.length} added)
                <div className="admin-image-row">
                  <div className="admin-image-preview">
                    {form.images[0] || form.imageUrl.trim() ? (
                      <img
                        src={form.images[0] || form.imageUrl.trim()}
                        alt="Cover preview"
                      />
                    ) : (
                      <ImagePlus size={22} />
                    )}
                  </div>
                  <div>
                    <label className="upload-button">
                      Upload photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFilesSelected}
                      />
                    </label>
                    <div className="admin-url-row">
                      <input
                        type="url"
                        placeholder="Or paste image URL (https://...)"
                        value={form.imageUrl}
                        onChange={e =>
                          setForm({ ...form, imageUrl: e.target.value })
                        }
                        onKeyDown={e => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addImageUrl();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="admin-add-url"
                        onClick={addImageUrl}
                      >
                        + Add URL
                      </button>
                    </div>
                  </div>
                </div>
                {form.images.length > 0 && (
                  <div className="admin-image-gallery">
                    {form.images.map((src, index) => (
                      <div className="admin-gallery-item" key={`${src.slice(0, 40)}-${index}`}>
                        <img src={src} alt={`Article angle ${index + 1}`} />
                        {index === 0 ? (
                          <span className="admin-cover-badge">Cover</span>
                        ) : (
                          <button
                            type="button"
                            className="admin-cover-button"
                            onClick={() => setCoverImage(index)}
                          >
                            Set cover
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-remove-image"
                          aria-label={`Remove image ${index + 1}`}
                          onClick={() => removeFormImage(index)}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="form-grid">
                <label>
                  Department
                  <select
                    value={form.category}
                    onChange={e =>
                      setCategory(e.target.value as Product["category"])
                    }
                  >
                    {departments.map(department => (
                      <option key={department.slug}>{department.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Brand / label
                  <input
                    required
                    value={form.brand}
                    onChange={e => setForm({ ...form, brand: e.target.value })}
                    placeholder="e.g. Polo Ralph Lauren"
                  />
                </label>
                <label className="wide">
                  Article name
                  <input
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. RL Diamond Quilted Jacket"
                  />
                </label>
                <label>
                  Price (₹)
                  <input
                    required
                    min="1"
                    type="number"
                    value={form.price}
                    onChange={e => setForm({ ...form, price: e.target.value })}
                  />
                </label>
                <label className="wide">
                  Description
                  <textarea
                    required
                    rows={3}
                    value={form.description}
                    onChange={e =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Describe fabric, tailoring, stitching, or fragrance notes..."
                  />
                </label>
              </div>
              <div className="size-editor">
                <div className="size-editor-heading">
                  <label>Available size tags *</label>
                  <div>
                    <button type="button" onClick={() => applyPreset("clothes")}>
                      S–XXL
                    </button>
                    <button type="button" onClick={() => applyPreset("shoes")}>
                      41–45
                    </button>
                    <button type="button" onClick={() => applyPreset("belts")}>
                      30–38
                    </button>
                    <button type="button" onClick={() => applyPreset("perfumes")}>
                      100ml
                    </button>
                    <button type="button" onClick={() => applyPreset("watches")}>
                      40mm
                    </button>
                  </div>
                </div>
                <div className="size-pills">
                  {Array.from(
                    new Set([
                      ...sizePools.clothes,
                      ...sizePools.shoes,
                      ...sizePools.belts,
                      ...sizePools.perfumes,
                      ...sizePools.watches,
                      ...form.sizes,
                    ])
                  ).map(size => (
                    <button
                      type="button"
                      key={size}
                      className={form.sizes.includes(size) ? "selected" : ""}
                      onClick={() => toggleSize(size)}
                    >
                      {size} {form.sizes.includes(size) && <Check size={12} />}
                    </button>
                  ))}
                </div>
                <div className="custom-size">
                  <input
                    value={customSize}
                    onChange={e => setCustomSize(e.target.value)}
                    placeholder="Add custom size tag (e.g. Free Size)"
                  />
                  <button type="button" onClick={addCustomSize}>
                    + Add
                  </button>
                </div>
              </div>
              <div className="admin-checks">
                <label>
                  <input
                    type="checkbox"
                    checked={form.isNew}
                    onChange={e =>
                      setForm({ ...form, isNew: e.target.checked })
                    }
                  />{" "}
                  Show <b>NEW</b> tag & push on top
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.isDrop}
                    onChange={e =>
                      setForm({ ...form, isDrop: e.target.checked })
                    }
                  />{" "}
                  Feature in Signature Drops
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.isBestseller}
                    onChange={e =>
                      setForm({ ...form, isBestseller: e.target.checked })
                    }
                  />{" "}
                  Feature in Best Sellers
                </label>
              </div>
              <div className="admin-form-actions">
                <button className="button button-dark full" type="submit">
                  {editingId ? (
                    "Save article changes"
                  ) : (
                    <>
                      <Plus size={16} /> Publish article to storefront
                    </>
                  )}
                </button>
                {editingId && (
                  <button
                    className="button admin-cancel-button"
                    type="button"
                    onClick={resetForm}
                  >
                    <X size={15} /> Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <p className="eyebrow">Storefront control</p>
                <h2>Manage live articles ({visibleProducts.length})</h2>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="refresh-orders"
                  onClick={syncAllLocalToSupabase}
                >
                  <RefreshCw size={13} /> Sync local to Supabase
                </button>
                <select
                  value={inventoryFilter}
                  onChange={e => setInventoryFilter(e.target.value)}
                >
                  <option>All</option>
                  {departments.map(department => (
                    <option key={department.slug}>{department.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="admin-inventory">
              {visibleProducts.map(product => {
                const coverImage = getPrimaryImage(product);
                const photoCount = getProductImages(product).length;
                return (
                <div
                  className={`admin-inventory-row ${product.soldOut ? "inventory-sold-out" : ""}`}
                  key={product.id}
                >
                  <div className="admin-row-product">
                    <div
                      className="admin-row-thumb"
                      style={
                        coverImage
                          ? { backgroundImage: `url(${coverImage})` }
                          : { background: product.tone }
                      }
                    />
                    <div>
                      <div className="admin-row-badges">
                        <span>{product.category}</span>
                        <span>{product.brand}</span>
                        {photoCount > 1 && <span>{photoCount} photos</span>}
                        {product.isNew && !product.soldOut && <b>NEW</b>}
                        {product.soldOut && <b>SOLD OUT</b>}
                      </div>
                      <strong>{product.name}</strong>
                      <small>
                        {money(product.price)} · Sizes: {product.sizes.join(", ")}
                      </small>
                    </div>
                  </div>
                  <div className="admin-row-actions">
                    <button className="edit" onClick={() => beginEdit(product)}>
                      Edit
                    </button>
                    <button onClick={() => toggleSoldOut(product.id)}>
                      {product.soldOut ? (
                        <>
                          <RefreshCw size={13} /> Restock
                        </>
                      ) : (
                        <>Mark sold out</>
                      )}
                    </button>
                    <button
                      className="danger"
                      onClick={() => remove(product.id)}
                    >
                      <Trash2 size={13} />{" "}
                      {pendingDelete === product.id ? "Confirm?" : "Remove"}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </section>
          <section className="admin-panel admin-orders">
            <div className="admin-panel-heading">
              <div>
                <p className="eyebrow">Customer orders</p>
                <h2>Online order requests ({orders.length})</h2>
              </div>
              <button className="refresh-orders" onClick={refreshOrders}>
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
            {orders.length === 0 ? (
              <p className="admin-note">
                No online orders yet. New requests will appear here after
                checkout.
              </p>
            ) : (
              <div className="orders-table">
                {orders.map(order => (
                  <div className="order-row" key={order.id}>
                    <div>
                      <strong>
                        #{order.id} · {order.customerName}
                      </strong>
                      <span>
                        {order.phone} · {money(order.total)} ·{" "}
                        <select
                          aria-label={`Order #${order.id} status`}
                          value={order.status}
                          onChange={e =>
                            changeOrderStatus(order.id, e.target.value)
                          }
                        >
                          <option value="new">new</option>
                          <option value="contacted">contacted</option>
                          <option value="fulfilled">fulfilled</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      </span>
                      <small>{order.address}</small>
                      <small>{order.items}</small>
                    </div>
                    <a href={`tel:${order.phone}`}>Call customer</a>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      {message && <div className="admin-toast">{message}</div>}
    </div>
  );
}
