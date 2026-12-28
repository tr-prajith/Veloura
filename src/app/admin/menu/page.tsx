"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Modal from "@/components/admin/Modal";
import type { MenuRecord } from "@/types/domain";

const blank: Partial<MenuRecord> = {
  name: "",
  description: "",
  price: 0,
  category: "Mains",
  foodType: "Veg",
  image: "",
  available: true,
};

export default function Page() {
  const [items, setItems] = useState<MenuRecord[]>([]);
  const [edit, setEdit] = useState<Partial<MenuRecord> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/menu");
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Menu could not be loaded.");
      setItems(Array.isArray(json.data) ? json.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Menu could not be loaded.");
    }
  }

  useEffect(() => { void load(); }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit || busy || uploading) return;
    setBusy(true);
    setError("");
    try {
      const method = edit.id ? "PATCH" : "POST";
      const url = edit.id ? `/api/menu/${edit.id}` : "/api/menu";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(edit),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Dish could not be saved.");
      setEdit(null);
      setNotice(edit.id ? "Dish updated." : "Dish added.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dish could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(file: File) {
    setUploading(true);setError("");
    try{const body=new FormData();body.set("image",file);const response=await fetch("/api/uploads/image",{method:"POST",body});const json=await response.json().catch(()=>({}));if(!response.ok)throw new Error(json.error||"Upload failed");setEdit(current=>current?{...current,image:json.data.url}:current);}
    catch(e){setError(e instanceof Error?e.message:"Upload failed");}finally{setUploading(false)}
  }
  async function remove() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/menu/${deleteTarget.id}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Dish could not be deleted.");
      setDeleteTarget(null);
      setNotice("Dish deleted.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dish could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[.25em] text-gold">Menu management</p>
          <h1 className="mt-2 font-serif text-4xl">Dishes & availability</h1>
        </div>
        <button onClick={() => { setError(""); setEdit({ ...blank }); }} className="flex items-center gap-2 rounded-xl bg-espresso px-5 py-3 text-xs uppercase tracking-wider text-white transition hover:bg-black">
          <Plus size={16} /> Add dish
        </button>
      </div>

      {(error || notice) && (
        <div className={`mt-6 rounded-2xl border p-4 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-gold/20 bg-white text-black/60"}`}>
          {error || notice}
        </div>
      )}

      <div className="mt-8 overflow-hidden rounded-[2rem] border border-black/10 bg-white">
        <div className="divide-y divide-black/5">
          {items.map((item) => (
            <div key={item.id} className="grid gap-4 p-5 md:grid-cols-[1fr_130px_100px_100px] md:items-center">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="mt-1 text-xs text-black/45">{item.category} · {item.foodType} · {item.available ? "Available" : "Unavailable"}</p>
              </div>
              <p>₹{item.price}</p>
              <button onClick={() => { setError(""); setEdit(item); }} className="flex items-center gap-2 text-sm transition hover:text-gold"><Pencil size={15} /> Edit</button>
              <button onClick={() => setDeleteTarget(item)} className="flex items-center gap-2 text-sm text-red-700 transition hover:text-red-900"><Trash2 size={15} /> Delete</button>
            </div>
          ))}
          {!items.length && <div className="p-12 text-center text-sm text-black/40">No dishes yet.</div>}
        </div>
      </div>

      {edit && (
        <Modal title={edit.id ? "Edit dish" : "Add dish"} onClose={() => !busy && setEdit(null)}>
          <form onSubmit={save} className="grid gap-4">
            <input required value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Dish name" className="rounded-xl border p-3" />
            <textarea value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} placeholder="Description" className="rounded-xl border p-3" />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="0" step="0.01" value={edit.price ?? 0} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) })} className="rounded-xl border p-3" />
              <select value={edit.foodType ?? "Veg"} onChange={(e) => setEdit({ ...edit, foodType: e.target.value })} className="rounded-xl border p-3"><option>Veg</option><option>Non-Veg</option><option>Vegan</option></select>
            </div>
            <input value={edit.category ?? "Mains"} onChange={(e) => setEdit({ ...edit, category: e.target.value })} placeholder="Category" className="rounded-xl border p-3" />
            <label className="rounded-xl border border-dashed border-black/20 p-4 text-sm">
              Dish photo (JPG, PNG, WebP, AVIF, max 5 MB)
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploading} onChange={e=>{const f=e.target.files?.[0];if(f)void uploadImage(f)}} className="mt-2 block w-full text-xs"/>
            </label>
            {uploading&&<p className="text-xs text-gold">Uploading image…</p>}
            {edit.image&&<div className="rounded-xl border p-3"><img src={edit.image} alt="Dish preview" className="h-36 w-full rounded-lg object-cover"/><button type="button" onClick={()=>setEdit({...edit,image:""})} className="mt-2 text-xs text-red-700">Remove image</button></div>}
            <details><summary className="cursor-pointer text-xs text-black/50">Advanced: use an existing image URL</summary><input value={edit.image??""} onChange={e=>setEdit({...edit,image:e.target.value})} placeholder="https://..." className="mt-2 w-full rounded-xl border p-3"/></details>
            <label className="flex gap-2"><input type="checkbox" checked={edit.available ?? true} onChange={(e) => setEdit({ ...edit, available: e.target.checked })} /> Available to customers</label>
            <button disabled={busy||uploading} className="rounded-xl bg-gold p-4 text-xs uppercase tracking-wider disabled:opacity-50">{busy ? "Saving…" : "Save dish"}</button>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal title="Delete dish?" onClose={() => !busy && setDeleteTarget(null)}>
          <p className="text-sm leading-6 text-black/55">Remove <b>{deleteTarget.name}</b> from the menu? This action cannot be undone.</p>
          <div className="mt-6 flex justify-end gap-3">
            <button disabled={busy} onClick={() => setDeleteTarget(null)} className="rounded-xl border px-5 py-3 text-sm">Keep dish</button>
            <button disabled={busy} onClick={remove} className="rounded-xl bg-red-700 px-5 py-3 text-sm text-white disabled:opacity-50">{busy ? "Deleting…" : "Delete dish"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
