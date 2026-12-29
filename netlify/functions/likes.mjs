import { getStore, getDeployStore } from '@netlify/blobs';
import { handleLikes } from '../../server/likes.mjs';

export default async function likes(request) {
  // Netlify 的预览地址含有部署前缀。测试赞随预览隔离，正式站点跨部署保留。
  const host = new URL(request.url).hostname;
  const preview = host.endsWith('.netlify.app') && host.includes('--');
  const options = { name: 'choumao-likes-v1', consistency: 'strong' };
  return handleLikes(request, () => (preview ? getDeployStore(options) : getStore(options)));
}
