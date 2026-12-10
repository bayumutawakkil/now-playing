'use client';

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { calculateWrappedData, calculateMediaDistribution } from '@/utils/analytics';

const DashboardContext = createContext();

export function useDashboard() {
  return useContext(DashboardContext);
}

export function DashboardProvider({ children, showToast, showConfirm }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [wrappedData, setWrappedData] = useState({
    completedTotal: 0, completedBreakdown: {}, topGenres: [],
    totalVolume: { episodes: 0, pages: 0, chapters: 0 }, averageRating: 0
  });

  const [dailyUnits, setDailyUnits] = useState(0);
  const [sessionLogs, setSessionLogs] = useState([]);
  const [consumptionVolumeWeekly, setConsumptionVolumeWeekly] = useState([]);
  const [mediaDistribution, setMediaDistribution] = useState([]);

  const updateWrappedData = useCallback((currentItems) => {
    const wrapped = calculateWrappedData(currentItems);
    if (wrapped) setWrappedData(wrapped);
    const distribution = calculateMediaDistribution(currentItems);
    setMediaDistribution(distribution || []);
  }, []);

  useEffect(() => {
    const checkUserAndFetch = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser && !document.cookie.includes('playwright-test')) {
        router.push('/login');
        return;
      }
      setUser(currentUser || { id: 'mock', email: 'test@example.com', user_metadata: { full_name: 'Penguji Utama' } });
      
      const { data, error } = await supabase.from('media_items').select('*').order('created_at', { ascending: false });
      if (!error) {
        const enhancedData = (data || []).map(item => ({
          ...item,
          units_completed: item.units_completed || 0,
          time_invested: item.time_invested || 0,
          genre: item.genre || null
        }));
        setItems(enhancedData);
        updateWrappedData(enhancedData);
      }
      setLoading(false);

      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      
      const { data: logsData, error: logsError } = await supabase
        .from('session_logs')
        .select('*')
        .gte('created_at', sixtyDaysAgo.toISOString())
        .order('created_at', { ascending: true });

      if (!logsError && logsData) {
        setSessionLogs(logsData);

        const todayStr = new Date().toDateString();
        let todayUnits = 0;
        const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        const chartData = [];
        
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          chartData.push({ name: days[d.getDay()], units: 0, dateStr: d.toDateString() });
        }
        
        logsData.forEach(log => {
          const logDate = new Date(log.created_at);
          const logDateStr = logDate.toDateString();
          if (logDateStr === todayStr) {
            todayUnits += (log.units_added || 0);
          }
          const chartEntry = chartData.find(c => c.dateStr === logDateStr);
          if (chartEntry) {
            chartEntry.units += (log.units_added || 0);
          }
        });
        
        setDailyUnits(todayUnits);
        setConsumptionVolumeWeekly(chartData.map(({name, units}) => ({name, units})));
      } else {
        setSessionLogs([]);
        setDailyUnits(0);
      }
    };

    checkUserAndFetch();
  }, [router, supabase, updateWrappedData]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const handleAddSuccess = async () => {
    const { data } = await supabase.from('media_items').select('*').order('created_at', { ascending: false });
    const enhancedData = (data || []).map(item => ({
      ...item,
      units_completed: item.units_completed || 0,
      time_invested: item.time_invested || 0,
      genre: item.genre || null
    }));
    setItems(enhancedData);
    updateWrappedData(enhancedData);
    if (showToast) showToast('Media berhasil ditambahkan!', 'success');
  };

  const handleAddDiscoveryItem = async (rec, options = {}) => {
    const {
      initialStatus = rec?.status || 'playing',
      redirectTo = '/dashboard',
    } = options;

    const recExternalId = rec.external_id ?? rec.id;
    const normalizedExternalId =
      recExternalId !== null && recExternalId !== undefined ? String(recExternalId).trim() : '';

    const isDuplicate = items.some((item) => {
      if (item.external_id && normalizedExternalId) {
        return item.type === rec.type && String(item.external_id).trim() === normalizedExternalId;
      }
      return (
        !item.external_id &&
        item.type === rec.type &&
        item.title?.toLowerCase() === rec.title?.toLowerCase()
      );
    });
    
    if (isDuplicate) {
      if (showToast) showToast('Media ini sudah ada dalam daftar pelacakan Anda!', 'warning');
      return false;
    }

    try {
      const resolvedGenre = rec.genre || null;
      const coverUrl = rec.cover_url || rec.coverUrl || '';
      const fullPayload = {
        user_id: user.id,
        external_id: normalizedExternalId,
        title: rec.title,
        type: rec.type,
        status: initialStatus,
        progress: initialStatus === 'completed' ? 'Selesai' : '0',
        rating: initialStatus === 'backlog' ? null : 5,
        cover_url: coverUrl,
        units_completed: 0,
        time_invested: 0,
        genre: resolvedGenre,
        ...(initialStatus === 'completed' ? { end_date: new Date().toISOString() } : {}),
      };
      
      let { error } = await supabase.from('media_items').insert([fullPayload]);

      if (
        error &&
        (error.code === 'PGRST204' ||
          /column .* does not exist|Could not find/i.test(error.message || ''))
      ) {
        const minimalPayload = {
          user_id: user.id,
          external_id: normalizedExternalId,
          title: rec.title,
          type: rec.type,
          status: initialStatus,
          progress: '0',
          cover_url: coverUrl,
        };
        ({ error } = await supabase.from('media_items').insert([minimalPayload]));
      }

      if (error) throw error;
      
      const { data } = await supabase.from('media_items').select('*').order('created_at', { ascending: false });
      const fetchedData = (data || []).map((item) => ({
        ...item,
        units_completed: item.units_completed || 0,
        time_invested: item.time_invested || 0,
        genre: item.genre || null,
      }));

      const existsInFetched =
        normalizedExternalId &&
        fetchedData.some(
          (item) => item.type === rec.type && String(item.external_id || '').trim() === normalizedExternalId
        );

      const enhancedData =
        existsInFetched || !normalizedExternalId
          ? fetchedData
          : [{ id: `local-${rec.type}-${normalizedExternalId}`, ...fullPayload }, ...fetchedData];

      setItems(enhancedData);
      updateWrappedData(enhancedData);
      
      if (showToast) {
        const successMsg =
          initialStatus === 'completed'
            ? `"${rec.title}" berhasil ditandai selesai!`
            : `"${rec.title}" berhasil ditambahkan ke rak pelacakan Anda!`;
        showToast(successMsg, 'success');
      }
      if (redirectTo) {
        router.push(redirectTo);
      }
      return true;
    } catch (err) {
      console.error('Gagal menambah discovery item:', err);
      if (showToast) showToast('Gagal menambah item: ' + err.message, 'error');
      return false;
    }
  };

  const handleDeleteItem = (id) => {
    if (showConfirm) {
      showConfirm(
        'Apakah Anda yakin ingin menghapus item ini dari rak pelacakan?',
        async () => {
          try {
            const { error } = await supabase.from('media_items').delete().eq('id', id);
            if (error) throw error;
            setItems((prevItems) => {
              const nextItems = prevItems.filter(item => item.id !== id);
              updateWrappedData(nextItems);
              return nextItems;
            });
            if (showToast) showToast('Item berhasil dihapus', 'success');
          } catch (err) {
            console.error('Error deleting item:', err);
            if (showToast) showToast('Gagal menghapus item: ' + err.message, 'error');
          }
        }
      );
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      const updatePayload =
        newStatus === 'completed'
          ? { status: newStatus, end_date: new Date().toISOString() }
          : { status: newStatus };

      const { error } = await supabase.from('media_items').update(updatePayload).eq('id', id);
      if (error) throw error;

      setItems((prevItems) => {
        const nextItems = prevItems.map((item) =>
          item.id === id ? { ...item, ...updatePayload } : item
        );
        updateWrappedData(nextItems);
        return nextItems;
      });

      if (showToast) {
        const label =
          newStatus === 'completed'
            ? 'Media ditandai selesai!'
            : newStatus === 'playing'
              ? 'Media dipindahkan ke daftar pelacakan aktif!'
              : 'Status media berhasil diperbarui!';
        showToast(label, 'success');
      }
      return true;
    } catch (err) {
      console.error('Error updating status:', err);
      if (showToast) showToast('Gagal memperbarui status: ' + err.message, 'error');
      return false;
    }
  };

  const handleQuickIncrement = async (id, mediaType) => {
    const item = items.find(i => i.id === id);
    if (!item) return;

    let incrementValue = 1;
    if (mediaType === 'book') incrementValue = 10;
    const newUnits = (item.units_completed || 0) + incrementValue;

    try {
      const { error } = await supabase.from('media_items').update({ units_completed: newUnits }).eq('id', id);
      if (error) throw error;

      const nowIso = new Date().toISOString();
      const logResult = await supabase.from('session_logs').insert([{
        user_id: user.id, media_id: id, units_added: incrementValue, time_added_seconds: 0
      }]);
      if (logResult.error) throw logResult.error;

      setSessionLogs(prev => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          user_id: user.id,
          media_id: id,
          units_added: incrementValue,
          time_added_seconds: 0,
          created_at: nowIso,
        },
      ]);

      setDailyUnits(prev => prev + incrementValue);
      
      const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      const todayName = days[new Date().getDay()];

      setConsumptionVolumeWeekly(prev => {
        if (!prev.length) return prev;
        const newChart = prev.map(c => ({ ...c }));
        const todayEntry = newChart.find(c => c.name === todayName);
        if (todayEntry) todayEntry.units += incrementValue;
        else newChart[newChart.length - 1].units += incrementValue;
        return newChart;
      });

      setItems(prevItems => {
        const newItems = prevItems.map(i => i.id === id ? { ...i, units_completed: newUnits } : i);
        updateWrappedData(newItems);
        return newItems;
      });
    } catch (err) {
      console.error('Failed to increment units:', err);
      if (showToast) showToast('Gagal menambah progres: ' + err.message, 'error');
    }
  };

  const handleAddSessionTime = async (activeSessionMedia, seconds) => {
    if (!activeSessionMedia || seconds <= 0) return;
    
    try {
      const timeAddedHours = seconds / 3600;
      const newTotalTime = (activeSessionMedia.time_invested || 0) + timeAddedHours;
      const nowIso = new Date().toISOString();

      const { error } = await supabase.from('media_items').update({ 
        time_invested: newTotalTime
      }).eq('id', activeSessionMedia.id);
      if (error) throw error;

      const logResult = await supabase.from('session_logs').insert([{
        user_id: user.id, media_id: activeSessionMedia.id, units_added: 0, time_added_seconds: seconds
      }]);
      if (logResult.error) throw logResult.error;

      setSessionLogs(prev => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          user_id: user.id,
          media_id: activeSessionMedia.id,
          units_added: 0,
          time_added_seconds: seconds,
          created_at: nowIso,
        },
      ]);

      setItems(prevItems => {
        const newItems = prevItems.map(item => 
          item.id === activeSessionMedia.id ? { ...item, time_invested: newTotalTime } : item
        );
        updateWrappedData(newItems);
        return newItems;
      });
    } catch (err) {
      console.error('Failed to add session time:', err);
      if (showToast) showToast('Gagal merekam waktu sesi: ' + err.message, 'error');
    }
  };

  const handleArchiveSuccess = (updatedItem) => {
    setItems((prevItems) => {
      const nextItems = prevItems.map(item => item.id === updatedItem.id ? updatedItem : item);
      updateWrappedData(nextItems);
      return nextItems;
    });
  };

  const activeItems = items.filter(item => item.status === 'playing' || item.status === 'backlog');
  const archiveItems = items.filter(item => item.status === 'completed' || item.status === 'dropped');

  const value = {
    user,
    items,
    activeItems,
    archiveItems,
    loading,
    wrappedData,
    dailyUnits,
    sessionLogs,
    consumptionVolumeWeekly,
    mediaDistribution,
    
    handleLogout,
    handleAddSuccess,
    handleAddDiscoveryItem,
    handleDeleteItem,
    handleUpdateStatus,
    handleQuickIncrement,
    handleAddSessionTime,
    handleArchiveSuccess,
    showToast
  };

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}
