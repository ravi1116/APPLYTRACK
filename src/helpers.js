export async function api(path, method = "GET", data) {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}
export const localDate = (date) =>
  new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export const format = (date, options) =>
  new Date(date).toLocaleString("en-GB", options);
