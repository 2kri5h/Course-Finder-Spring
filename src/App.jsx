import React, { lazy, Suspense } from 'react';
import { Helmet } from 'react-helmet-async';
import { useSelector } from 'react-redux';
import { ThemeProvider } from 'styled-components/macro';

import CompareTray from 'components/Compare/CompareTray';
import { GlobalStyles2, LoaderAnimation } from 'components/shared';
import { AppRoutes } from 'routes';
import { selectAuthLoading } from 'store/authSlice';
import { selectTheme } from 'store/settingsSlice';
import { themes, GlobalStyles } from 'styles';

const GradeModal = lazy(() => import('components/shared/GradeModal'));
const CommandPalette = lazy(() => import('components/CommandPalette/CommandPalette'));

import './index.css';

// ? for viewing course resource pdfs
// import worker from 'pdfjs-dist/build/pdf.worker.entry'
// import { pdfjs } from 'react-pdf'
// pdfjs.GlobalWorkerOptions.workerSrc = worker

const App = () => {
  const theme = useSelector(selectTheme)
  const authLoading = useSelector(selectAuthLoading)
  // usePageTracking()

  return (

      <ThemeProvider theme={themes[theme] ?? themes.dark}>
        <Helmet>
          <title>Course Finder</title>
          <meta
            name="description"
            content="IIT Bombay's resources sharing website"
          />
        </Helmet>
        <GlobalStyles />
        <GlobalStyles2 />
        <LoaderAnimation fixed disable={!authLoading} />

        <Suspense fallback={<LoaderAnimation fixed />}>
          <AppRoutes />
        </Suspense>
        <Suspense fallback={null}>
          <CommandPalette />
          <GradeModal />
        </Suspense>
        <CompareTray />
      </ThemeProvider>
 
  );
};

export default App;



