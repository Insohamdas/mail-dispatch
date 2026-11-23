-- KEYS[1] = rl:{senderId}:{hourWindow}
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
if count > 0 then
  local newCount = redis.call('DECR', KEYS[1])
  return newCount
end
return 0
