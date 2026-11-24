local nowMs           = tonumber(ARGV[1])
local hourlyLimit     = tonumber(ARGV[2])
local minDelayMs      = tonumber(ARGV[3])
local nextHourStartMs = tonumber(ARGV[4])
local quotaTtlSec     = tonumber(ARGV[5])

local currentCount = tonumber(redis.call('GET', KEYS[1]) or '0')
if currentCount >= hourlyLimit then
  return { 'HOUR_FULL', nextHourStartMs, currentCount }
end

local nextSendMs = tonumber(redis.call('GET', KEYS[2]) or '0')
local slotTs = math.max(nowMs, nextSendMs)

if slotTs >= nextHourStartMs then
  return { 'HOUR_FULL', nextHourStartMs, currentCount }
end

if slotTs > nowMs then
  return { 'WAIT', slotTs, currentCount }
end

local newCount = redis.call('INCR', KEYS[1])
if newCount == 1 then
  redis.call('EXPIRE', KEYS[1], quotaTtlSec)
end

local newNextSend = slotTs + minDelayMs
redis.call('SET', KEYS[2], newNextSend, 'PX', math.max(3600000, minDelayMs + 1000))

return { 'OK', newNextSend, newCount }
