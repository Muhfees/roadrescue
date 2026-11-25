// Browser previews keep the bearer token only for the lifetime of this page.
let current: string | null = null;
export const readToken = async () => current;
export const saveToken = async (token: string) => { current = token; };
export const clearToken = async () => { current = null; };
