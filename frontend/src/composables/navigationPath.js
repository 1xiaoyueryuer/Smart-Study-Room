export function isActivePath(currentPath, index) {
  if (index === '/') return currentPath === '/'
  return currentPath === index || currentPath.startsWith(index + '/')
}
