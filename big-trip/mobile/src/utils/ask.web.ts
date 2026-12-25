export const ask = async (title: string, text: string, _yes: string, _harsh = false) => window.confirm(`${title}\n${text}`);
export const tell = (title: string, text = '') => window.alert(`${title}\n${text}`);
