import { ActionForm, Submit } from "@/components/forms";
import { Field } from "@/components/ui";
import { GALLERY_CATEGORIES, type Album } from "@/lib/data/gallery";
import { createAlbum, updateAlbum } from "./actions";

/** New-album form, or the edit form when `album` is given. */
export function AlbumForm({ album }: { album?: Album }) {
  return (
    <ActionForm action={album ? updateAlbum : createAlbum} keep={!!album} className="grid gap-4 sm:grid-cols-2">
      {album && <input type="hidden" name="id" value={album.id} />}
      <div className="sm:col-span-2">
        <Field label="অ্যালবামের নাম">
          <input name="title" required minLength={2} defaultValue={album?.title} className="field" placeholder="যেমন: ডিসেম্বরের ফিস্ট ২০২৬" />
        </Field>
      </div>
      <Field label="ধরন">
        <select name="category" defaultValue={album?.category ?? "event"} className="field">
          {Object.entries(GALLERY_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="তারিখ">
        <input type="date" name="event_date" defaultValue={album?.eventDate ?? ""} className="field" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="বর্ণনা (ঐচ্ছিক)">
          <textarea name="description" rows={2} defaultValue={album?.description ?? ""} className="field" />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="is_public" defaultChecked={album?.isPublic ?? true} className="size-4 accent-navy" /> ওয়েবসাইটে সবাই দেখতে পাবে
      </label>
      <div className="sm:col-span-2"><Submit>{album ? "সংরক্ষণ করুন" : "অ্যালবাম তৈরি করুন"}</Submit></div>
    </ActionForm>
  );
}
