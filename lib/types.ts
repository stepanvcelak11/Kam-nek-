export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  partner_id: string | null;
  gender: "m" | "f" | null;
  timezone?: string | null;
};

export type DailyPhoto = {
  id: string;
  user_id: string;
  day: string;
  photo_path: string;
  caption: string | null;
  created_at: string;
};

export type PhotoReaction = { id: string; photo_id: string; user_id: string; emoji: string };

export type Answer = {
  id: string;
  user_id: string;
  day: string;
  question_index: number;
  my_answer: string;
  partner_guess: string;
  created_at: string;
};

export type GuessRating = { id: string; day: string; rater_id: string; guesser_id: string; correct: boolean };

export type QuestionComment = { id: string; day: string; user_id: string; body: string; created_at: string };

export type CallTopic = {
  id: string;
  day: string;
  question_index: number;
  added_by: string;
  done: boolean;
  done_at: string | null;
  created_at: string;
};

export type Capsule = {
  id: string;
  author_id: string;
  recipient_id: string;
  title: string;
  body: string | null;
  photo_path: string | null;
  voice_path: string | null;
  lock_type: "time" | "mood";
  unlock_at: string | null;
  mood_label: string | null;
  opened_at: string | null;
  created_at: string;
};

export type Envelope = {
  id: string;
  author_id: string;
  title: string;
  lock_type: "time" | "mood";
  unlock_at: string | null;
  mood_label: string | null;
  opened_at: string | null;
  created_at: string;
  has_text: boolean;
  has_photo: boolean;
  has_voice: boolean;
  is_unlocked: boolean;
};

export type WishItem = {
  id: string;
  title: string;
  note: string | null;
  category: string;
  priority: boolean;
  done: boolean;
  done_at: string | null;
  created_by: string;
  created_at: string;
};

export type WelcomeNote = {
  id: string;
  author_id: string;
  recipient_id: string;
  message: string;
  photo_path: string | null;
  created_at: string;
};

export type Board = {
  user_id: string;
  message: string | null;
  photo_path: string | null;
  updated_at: string;
  status: string | null;
  status_at: string | null;
};

export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  image_path: string | null;
  audio_path: string | null;
};

export type EventKind = "plan" | "together" | "me" | "partner" | "important";
export type CalEvent = {
  id: string;
  title: string;
  note: string | null;
  day: string;
  end_day: string | null;
  time: string | null;
  kind: EventKind;
  created_by: string;
  created_at: string;
};
