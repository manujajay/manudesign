
CREATE OR REPLACE FUNCTION public.touch_chat_thread_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  UPDATE public.chat_threads SET updated_at = now() WHERE id = NEW.thread_id;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.touch_chat_thread_updated_at() FROM PUBLIC, anon, authenticated;
