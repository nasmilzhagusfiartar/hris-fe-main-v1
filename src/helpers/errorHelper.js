import { translateApiMessage } from "@/utils/apiMessage";

const GENERIC_SERVER_ERROR = "Something went wrong. Please try again later.";

export function handleError(error) {
  if (!error?.response) {
    return translateApiMessage(error?.message || "Network error occurred");
  }

  const { status, data } = error.response;

  if (status === 422) {
    return data?.errors || data?.message || "Validation failed";
  }

  if (status >= 500 && status !== 503) {
    const baseMsg =
      data?.message && !String(data.message).startsWith("Internal Server Error")
        ? data.message
        : GENERIC_SERVER_ERROR;
    return data?.error_ref ? `${baseMsg} (Ref: ${data.error_ref})` : baseMsg;
  }

  return translateApiMessage(
    data?.message || GENERIC_SERVER_ERROR
  );
}
