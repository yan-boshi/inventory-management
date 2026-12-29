// keep-alive 页面：首次激活由 onMounted 负责加载，之后每次重新激活时刷新数据
export function createActivatedRefresh(refresh: () => unknown) {
  let isFirstActivation = true
  return () => {
    if (isFirstActivation) {
      isFirstActivation = false
      return
    }
    refresh()
  }
}
