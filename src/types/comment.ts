export interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: number;
  editedAt?: number;
  replyTo?: string;
}
