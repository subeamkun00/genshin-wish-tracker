
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";

interface GameAccount {
  id: string;
  uid: string;
  nickname: string;
  server: string;
}

function GameAccounts() {
  const { t } = useLanguage();
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<GameAccount[]>([]);
  const [uid, setUid] = useState("");
  const [nickname, setNickname] = useState("");
  const [server, setServer] = useState("Asia");

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load accounts from Supabase
  const loadAccounts = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("game_accounts")
      .select("id, uid, nickname, server")
      .order("nickname");

    if (error) {
      setError(error.message);
      return;
    }

    const loadedAccounts = data ?? [];
    setAccounts(loadedAccounts);

    const storageKey = `selectedGameAccount:${user.id}`;
    const savedId = localStorage.getItem(storageKey);

    const savedExists = loadedAccounts.some(
      (account) => account.id === savedId
    );

    const activeId = savedExists
      ? savedId!
      : loadedAccounts[0]?.id ?? "";

    setSelectedAccountId(activeId);

    if (activeId) {
      localStorage.setItem(storageKey, activeId);
    } else {
      localStorage.removeItem(storageKey);
    }
  };

  useEffect(() => {
    if (user) {
      loadAccounts();
    }
  }, [user]);

  // Select active account
  const handleSelectAccount = (id: string) => {
    setSelectedAccountId(id);

    if (user) {
      localStorage.setItem(
        `selectedGameAccount:${user.id}`,
        id
      );
    }
  };

  // Reset form
  const resetForm = () => {
    setUid("");
    setNickname("");
    setServer("Asia");
    setEditingId(null);
  };

  // Add or update account
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) return;

    setError("");
    setMessage("");

    const cleanUid = uid.trim();
    const cleanNickname = nickname.trim();

    if (!/^\d{9,10}$/.test(cleanUid)) {
     setError(t("Genshin UID must contain 9–10 digits.", "UID ต้องเป็นตัวเลข 9–10 หลัก"));
     return;
    }

    if (!cleanNickname) {
      setError(t("Please enter an account nickname.", "กรุณากรอกชื่อเล่นบัญชี"));
      return;
    }

    setLoading(true);

    try {
      if (editingId) {
        const { error } = await supabase
          .from("game_accounts")
          .update({
            uid: cleanUid,
            nickname: cleanNickname,
            server,
          })
          .eq("id", editingId);

        if (error) throw error;

        setMessage(t("Account updated successfully.", "แก้ไขบัญชีเรียบร้อย"));
      } else {
        const { error } = await supabase
          .from("game_accounts")
          .insert({
            user_id: user.id,
            uid: cleanUid,
            nickname: cleanNickname,
            server,
          });

        if (error) throw error;

        setMessage(t("Account added successfully.", "เพิ่มบัญชีเรียบร้อย"));
      }

      resetForm();
      await loadAccounts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Something went wrong.", "เกิดข้อผิดพลาด")
      );
    } finally {
      setLoading(false);
    }
  };

  // Edit account
  const handleEdit = (account: GameAccount) => {
    setUid(account.uid);
    setNickname(account.nickname);
    setServer(account.server);
    setEditingId(account.id);
    setError("");
    setMessage("");
  };

  // Delete account
  const handleDelete = async (id: string) => {
    if (!user) return;

    const confirmed = window.confirm(
      t("Are you sure you want to delete this game account?", "ต้องการลบบัญชีเกมนี้ใช่ไหม")
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error } = await supabase
      .from("game_accounts")
      .delete()
      .eq("id", id);

    if (error) {
      setError(error.message);
      return;
    }

    if (selectedAccountId === id) {
      localStorage.removeItem(
        `selectedGameAccount:${user.id}`
      );
      setSelectedAccountId("");
    }

    setMessage(t("Account deleted successfully.", "ลบบัญชีเรียบร้อย"));
    await loadAccounts();
  };

  return (
    <div className="gw-accounts mx-auto w-full max-w-5xl pb-6">
      <div className="mb-6">
        <h1 className="mb-2 text-3xl font-bold">{t("Game Accounts", "บัญชีเกม")}</h1>
        <p className="text-gray-500">{t("Manage your Genshin Impact accounts.", "จัดการบัญชี Genshin Impact ของคุณ")}</p>
      </div>

      {/* Account Form */}
      <div className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-xl font-semibold">
          {editingId ? t("Edit Account", "แก้ไขบัญชี") : t("Add New Account", "เพิ่มบัญชีใหม่")}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block font-medium">
              {t("Account Nickname", "ชื่อเล่นบัญชี")}
            </label>

            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full rounded-lg border p-3"
              placeholder={t("My Main Account", "บัญชีหลักของฉัน")}
              required
            />
          </div>

          <div>
            <label className="mb-2 block font-medium">
              {t("Genshin UID", "UID ของ Genshin")}
            </label>

            <input
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              className="w-full rounded-lg border p-3"
              placeholder={t("Enter your 9 or 10 digit UID", "กรอก UID 9 หรือ 10 หลัก")}
              inputMode="numeric"
              maxLength={10}
              required
            />
          </div>

          <div>
            <label className="mb-2 block font-medium">
              {t("Server", "เซิร์ฟเวอร์")}
            </label>

            <select
              value={server}
              onChange={(e) => setServer(e.target.value)}
              className="w-full rounded-lg border p-3"
            >
              <option value="Asia">Asia</option>
              <option value="America">America</option>
              <option value="Europe">Europe</option>
              <option value="TW/HK/MO">TW / HK / MO</option>
            </select>
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          {message && (
            <p className="text-sm text-green-600">{message}</p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="gw-action gw-action-main"
            >
              {loading
                ? t("Saving...", "กำลังบันทึก...")
                : editingId
                  ? t("Save Changes", "บันทึกการแก้ไข")
                  : t("Add Account", "เพิ่มบัญชี")}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="gw-action"
              >
                {t("Cancel", "ยกเลิก")}
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Account List */}
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-xl font-semibold">
          {t("My Accounts", "บัญชีของฉัน")} ({accounts.length})
        </h2>

        {accounts.length > 0 && (
          <div className="mb-6">
            <label className="mb-2 block font-medium">
              {t("Active Game Account", "บัญชีเกมที่ใช้อยู่")}
            </label>

            <select
              value={selectedAccountId}
              onChange={(e) => handleSelectAccount(e.target.value)}
              className="w-full rounded-lg border p-3"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.nickname} - {account.uid} ({account.server})
                </option>
              ))}
            </select>

            <p className="mt-2 text-xs text-gray-400">
              {t("This account is selected for wish tracking.", "ใช้บัญชีนี้สำหรับติดตามการสุ่ม")}
            </p>
          </div>
        )}

        {accounts.length === 0 ? (
          <p className="text-gray-400">
            {t("No game accounts added yet.", "ยังไม่มีบัญชีเกม")}
          </p>
        ) : (
          <div className="space-y-3">
            {accounts.map((account) => (
              <div
                key={account.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">
                      {account.nickname}
                    </h3>

                    {selectedAccountId === account.id && (
                      <span className="rounded-full bg-purple-100 px-2 py-1 text-xs text-purple-700">
                        {t("Active", "ใช้งานอยู่")}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-gray-500">
                    UID: {account.uid}
                  </p>

                  <p className="text-sm text-purple-600">
                    {t("Server", "เซิร์ฟเวอร์")}: {account.server}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(account)}
                    className="gw-action"
                  >
                    {t("Edit", "แก้ไข")}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(account.id)}
                    className="gw-action gw-action-danger"
                  >
                    {t("Delete", "ลบ")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default GameAccounts;
