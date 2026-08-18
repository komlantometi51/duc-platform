"use client";

import { useState, useEffect, useRef } from "react";
import { Message, User } from "@prisma/client";
import { supabase } from "@/lib/supabase";
import { Send } from "lucide-react";

type MessageAvecExpediteur = Message & {
  expediteur: Pick<User, "nom" | "prenom">;
};

interface ChatPanelProps {
  initialMessages: MessageAvecExpediteur[];
  currentUser: Pick<User, "id" | "nom" | "prenom">;
  recipient: Pick<User, "id" | "nom" | "prenom">;
}

export default function ChatPanel({
  initialMessages,
  currentUser,
  recipient,
}: ChatPanelProps) {
  const [messages, setMessages] = useState(initialMessages);
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  // Marquer les messages comme lus au chargement du panneau
  useEffect(() => {
    const unreadMessageIds = initialMessages
      .filter((msg) => !msg.lu && msg.destinataireId === currentUser.id)
      .map((msg) => msg.id);

    if (unreadMessageIds.length > 0) {
      const markAsRead = async () => {
        const promises = unreadMessageIds.map((id) =>
          fetch(`/api/messages/${id}/lu`, { method: "PATCH" }),
        );
        await Promise.all(promises);

        setMessages((current) =>
          current.map((msg) =>
            unreadMessageIds.includes(msg.id) ? { ...msg, lu: true } : msg,
          ),
        );
      };
      markAsRead();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessages, currentUser.id]);

  useEffect(() => {
    const channel = supabase
      .channel("messages-channel")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "Message",
          filter: `destinataireId=in.(${currentUser.id},${recipient.id})`,
        },
        (payload) => {
          // Pour éviter de dupliquer le message que l'on vient d'envoyer,
          // on pourrait vérifier si le message existe déjà dans l'état.
          // Ici, on suppose que le destinataire est l'autre personne.
          const newMsg = payload.new as Message;
          if (
            (newMsg.expediteurId === currentUser.id &&
              newMsg.destinataireId === recipient.id) ||
            (newMsg.expediteurId === recipient.id &&
              newMsg.destinataireId === currentUser.id)
          ) {
            // On ne peut pas faire le `include` ici, donc on simule l'objet
            const msgWithSender = {
              ...newMsg,
              expediteur:
                newMsg.expediteurId === currentUser.id
                  ? currentUser
                  : recipient,
            };
            setMessages((prevMessages) => [...prevMessages, msgWithSender]);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser, recipient]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim() === "") return;

    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contenu: newMessage,
        destinataireId: recipient.id,
      }),
    });

    setNewMessage("");
  };

  return (
    <div className="flex h-[70vh] flex-col rounded-lg border border-slate-line bg-slate-card">
      <div className="border-b border-slate-line p-4">
        <h2 className="font-display text-lg font-bold text-white">
          Messagerie avec {recipient.prenom} {recipient.nom}
        </h2>
        <p className="text-sm text-fog">Conducteur de travaux</p>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.expediteurId === currentUser.id ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`relative max-w-xs rounded-lg px-3 py-2 lg:max-w-md ${
                msg.expediteurId === currentUser.id
                  ? "bg-amber text-navy"
                  : "bg-slate-line/50 text-white"
              }`}
            >
              {/* Indicateur "non lu" */}
              {msg.expediteurId !== currentUser.id && !msg.lu && (
                <div className="absolute -left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-amber"></div>
              )}
              <p className="text-sm">{msg.contenu}</p>
            </div>
            <p className="mt-1 text-xs text-fog">
              {new Date(msg.createdAt).toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <form
        onSubmit={handleSendMessage}
        className="flex items-center gap-2 border-t border-slate-line p-4"
      >
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Votre message..."
          className="w-full flex-1 rounded-md border border-slate-line bg-navy px-3 py-2 text-white placeholder:text-fog/40 focus:border-amber focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-md bg-amber p-2 text-navy transition-colors hover:bg-amber-dim"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
