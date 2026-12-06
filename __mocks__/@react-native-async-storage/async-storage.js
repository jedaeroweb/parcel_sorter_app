/* jest 용 AsyncStorage 모의 모듈 (메모리 저장) */
const store = new Map();

const storage = {
  getItem: jest.fn(async key => (store.has(key) ? store.get(key) : null)),
  setItem: jest.fn(async (key, value) => {
    store.set(key, value);
  }),
  removeItem: jest.fn(async key => {
    store.delete(key);
  }),
  clear: jest.fn(async () => {
    store.clear();
  }),
  getAllKeys: jest.fn(async () => Array.from(store.keys())),
};

module.exports = {
  __esModule: true,
  default: storage,
  createAsyncStorage: () => storage,
};
